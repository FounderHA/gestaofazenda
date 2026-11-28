-- =============================================================================
-- Etapa 3 — Base de acesso: perfis, fazendas, vínculos e funções de permissão.
-- Decisões: docs/decisoes/0002 (multi-fazenda), 0003 (papéis/RLS), 0006 (colunas
-- padrão e exclusão lógica).
-- =============================================================================

-- Funções internas ficam no schema "private", que NÃO é exposto pela API.
create schema if not exists private;
revoke all on schema private from public;
alter default privileges in schema private revoke execute on functions from public;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Colunas padrão (created_*/updated_*) preenchidas pelo banco, nunca pelo app.
-- -----------------------------------------------------------------------------
create or replace function private.set_audit_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := auth.uid();
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Perfis (1 por usuário do Supabase Auth)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  full_name text not null default '' check (char_length(full_name) <= 120),
  -- Master: só por migração ou painel. O app não tem permissão nesta coluna.
  is_master boolean not null default false,
  theme text not null default 'sistema' check (theme in ('claro', 'escuro', 'sistema')),
  font_size text not null default 'normal' check (font_size in ('pequena', 'normal', 'grande', 'extra')),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.profiles is 'Perfil de cada usuário. is_master só muda por migração/painel.';

create trigger profiles_audit_columns
  before insert or update on public.profiles
  for each row execute function private.set_audit_columns();

-- Cria o perfil automaticamente quando o Master cria a conta no Auth.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Fazendas
-- -----------------------------------------------------------------------------
create table public.farms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  -- Dias com ordenha: 0 = domingo … 6 = sábado.
  milking_weekdays smallint[] not null default '{0,1,2,3,4,5,6}'
    check (milking_weekdays <@ '{0,1,2,3,4,5,6}'::smallint[]),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz
);
comment on table public.farms is 'Fazendas. Criação e exclusão lógica só pelo Master.';

create trigger farms_audit_columns
  before insert or update on public.farms
  for each row execute function private.set_audit_columns();

-- -----------------------------------------------------------------------------
-- Vínculo usuário × fazenda × papel
-- -----------------------------------------------------------------------------
create type public.farm_role as enum ('admin', 'operator');

create table public.farm_members (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  user_id uuid not null references public.profiles (id),
  role public.farm_role not null,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz
);
comment on table public.farm_members is 'Papel de cada usuário em cada fazenda (Admin/Operador). Só o Master altera.';

create unique index farm_members_farm_user_ativo
  on public.farm_members (farm_id, user_id) where deleted_at is null;
create index farm_members_user on public.farm_members (user_id) where deleted_at is null;

create trigger farm_members_audit_columns
  before insert or update on public.farm_members
  for each row execute function private.set_audit_columns();

-- -----------------------------------------------------------------------------
-- Funções de permissão (usadas em todas as políticas)
-- security definer: leem as tabelas sem passar pelo RLS, evitando recursão.
-- -----------------------------------------------------------------------------
create or replace function private.is_master()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_master from public.profiles p where p.id = (select auth.uid())),
    false
  );
$$;

create or replace function private.has_farm_role(
  p_farm_id uuid,
  p_roles public.farm_role[] default '{admin,operator}'
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.farm_members m
    join public.farms f on f.id = m.farm_id
    where m.farm_id = p_farm_id
      and m.user_id = (select auth.uid())
      and m.role = any (p_roles)
      and m.deleted_at is null
      and f.deleted_at is null
  );
$$;

-- Pode ver/usar a fazenda (Master ou qualquer papel nela).
create or replace function private.can_access_farm(p_farm_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_master() or private.has_farm_role(p_farm_id);
$$;

-- Pode administrar a fazenda (Master ou Admin dela).
create or replace function private.can_manage_farm(p_farm_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_master() or private.has_farm_role(p_farm_id, '{admin}');
$$;

-- O usuário logado e p_user têm alguma fazenda em comum?
create or replace function private.shares_farm_with(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.farm_members eu
    join public.farm_members outro on outro.farm_id = eu.farm_id
    where eu.user_id = (select auth.uid())
      and outro.user_id = p_user
      and eu.deleted_at is null
      and outro.deleted_at is null
  );
$$;

revoke all on all functions in schema private from public;
grant execute on function
  private.is_master(),
  private.has_farm_role(uuid, public.farm_role[]),
  private.can_access_farm(uuid),
  private.can_manage_farm(uuid),
  private.shares_farm_with(uuid)
to authenticated;

-- Admin pode mudar só os dias de ordenha; nome e exclusão são do Master.
create or replace function private.guard_farm_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
     and not private.is_master()
     and (new.name is distinct from old.name or new.deleted_at is distinct from old.deleted_at)
  then
    raise exception 'Somente o Master altera o nome ou exclui uma fazenda.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger farms_guard_update
  before update on public.farms
  for each row execute function private.guard_farm_update();

-- -----------------------------------------------------------------------------
-- Privilégios e RLS
-- Ninguém anônimo acessa nada. Sem DELETE: exclusão é lógica (deleted_at).
-- -----------------------------------------------------------------------------
revoke all on public.profiles, public.farms, public.farm_members from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, theme, font_size) on public.profiles to authenticated;
grant select, insert, update on public.farms to authenticated;
grant select, insert, update on public.farm_members to authenticated;

alter table public.profiles enable row level security;
alter table public.farms enable row level security;
alter table public.farm_members enable row level security;

-- Perfis: o próprio, quem divide fazenda comigo, o Master (aparece como autor).
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or is_master
    or (select private.is_master())
    or private.shares_farm_with(id)
  );

create policy profiles_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select private.is_master()))
  with check (id = (select auth.uid()) or (select private.is_master()));

-- Fazendas
create policy farms_select on public.farms
  for select to authenticated
  using (private.can_access_farm(id));

create policy farms_insert on public.farms
  for insert to authenticated
  with check ((select private.is_master()));

create policy farms_update on public.farms
  for update to authenticated
  using (private.can_manage_farm(id))
  with check (private.can_manage_farm(id));

-- Vínculos: vejo os meus e os colegas das minhas fazendas; só o Master altera.
create policy farm_members_select on public.farm_members
  for select to authenticated
  using (user_id = (select auth.uid()) or private.can_access_farm(farm_id));

create policy farm_members_insert on public.farm_members
  for insert to authenticated
  with check ((select private.is_master()));

create policy farm_members_update on public.farm_members
  for update to authenticated
  using ((select private.is_master()))
  with check ((select private.is_master()));
