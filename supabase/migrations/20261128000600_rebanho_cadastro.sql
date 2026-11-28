-- =============================================================================
-- Etapa 7A — Rebanho: proprietários e cadastro de animais.
-- Decisões: docs/decisoes/0004 (identificação), 0002 (multi-fazenda),
-- 0006 (colunas padrão, exclusão lógica). Especificação §6.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Proprietários (lista global; só o Master altera)
-- -----------------------------------------------------------------------------
create table public.owners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  sort_order smallint not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.owners is 'Proprietários dos animais (lista global).';
create unique index owners_nome on public.owners (lower(name));

create trigger owners_audit_columns
  before insert or update on public.owners
  for each row execute function private.set_audit_columns();

revoke all on public.owners from anon, authenticated;
grant select, insert, update on public.owners to authenticated;
alter table public.owners enable row level security;

create policy owners_select on public.owners for select to authenticated using (true);
create policy owners_insert on public.owners for insert to authenticated
  with check ((select private.is_master()));
create policy owners_update on public.owners for update to authenticated
  using ((select private.is_master())) with check ((select private.is_master()));

select private.enable_audit('public.owners');

insert into public.owners (name, sort_order) values
  ('Luciano', 1), ('Denice', 2), ('Rafael', 3), ('Gabriel', 4), ('Bruna', 5);

-- -----------------------------------------------------------------------------
-- Código do Animal: 6 caracteres aleatórios + 1 dígito verificador (Luhn mod 32)
-- Alfabeto Crockford Base32 (sem I, L, O, U). Ex.: "7KQ2M9X" (exibido 7KQ2M9-X).
-- A mesma conta existe em src/lib/codigo-animal.ts.
-- -----------------------------------------------------------------------------
create or replace function private.animal_code_valid(p_code text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  alfabeto constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  fator int := 1;
  soma int := 0;
  valor int;
  parcela int;
  i int;
begin
  if p_code is null or p_code !~ '^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{7}$' then
    return false;
  end if;
  for i in reverse 7..1 loop
    valor := strpos(alfabeto, substr(p_code, i, 1)) - 1;
    parcela := fator * valor;
    parcela := (parcela / 32) + (parcela % 32);
    soma := soma + parcela;
    fator := case when fator = 2 then 1 else 2 end;
  end loop;
  return soma % 32 = 0;
end;
$$;

grant execute on function private.animal_code_valid(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Animais
-- -----------------------------------------------------------------------------
create table public.animals (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  code text not null unique check (private.animal_code_valid(code)),
  marking_number text check (marking_number is null or char_length(btrim(marking_number)) between 1 and 30),
  name text check (name is null or char_length(btrim(name)) between 1 and 80),
  owner_id uuid references public.owners (id),
  species text not null default 'bovino' check (species = 'bovino'),
  breed_id uuid references public.breeds (id),
  sex text not null check (sex in ('femea', 'macho')),
  birth_date date check (birth_date is null or birth_date <= (now() at time zone 'America/Sao_Paulo')::date),
  mother_id uuid references public.animals (id),
  father_id uuid references public.animals (id),
  milk_avg_l numeric(6, 2) check (milk_avg_l is null or milk_avg_l between 0 and 200),
  -- Situação e estado reprodutivo: mudam pelos eventos (Etapa 7B).
  status text not null default 'na_fazenda'
    check (status in ('na_fazenda', 'vendida', 'abatida', 'morta', 'desaparecida')),
  repro_status text check (repro_status in ('vazia', 'inseminada', 'prenha')),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  constraint animals_sem_auto_parentesco check (mother_id <> id and father_id <> id),
  constraint animals_repro_so_femea check (sex = 'femea' or repro_status is null)
);
comment on table public.animals is 'Animais. Código global e imutável; marcação única por fazenda.';
comment on column public.animals.code is 'Código do Animal: 6 caracteres + dígito verificador (Luhn mod 32, Crockford Base32).';

create unique index animals_marcacao_por_fazenda
  on public.animals (farm_id, lower(btrim(marking_number)))
  where marking_number is not null and deleted_at is null;
create index animals_fazenda_situacao on public.animals (farm_id, status) where deleted_at is null;
create index animals_mae on public.animals (mother_id) where mother_id is not null;
create index animals_pai on public.animals (father_id) where father_id is not null;

create trigger animals_audit_columns
  before insert or update on public.animals
  for each row execute function private.set_audit_columns();

-- Regras que dependem de outras linhas.
create or replace function private.guard_animal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pai record;
begin
  if tg_op = 'UPDATE' then
    if new.code is distinct from old.code then
      raise exception 'O Código do Animal não pode ser alterado.' using errcode = '23514';
    end if;
    if new.farm_id is distinct from old.farm_id then
      raise exception 'A fazenda do animal não pode ser alterada aqui.' using errcode = '23514';
    end if;
  end if;

  -- Fêmea começa "vazia"; macho não tem estado reprodutivo.
  if tg_op = 'INSERT' then
    new.repro_status := case when new.sex = 'femea' then coalesce(new.repro_status, 'vazia') end;
  elsif new.sex is distinct from old.sex then
    new.repro_status := case when new.sex = 'femea' then 'vazia' end;
  end if;

  if new.mother_id is not null and not exists (
    select 1 from public.animals m
    where m.id = new.mother_id and m.farm_id = new.farm_id and m.sex = 'femea' and m.deleted_at is null
  ) then
    raise exception 'A mãe precisa ser uma fêmea da mesma fazenda.' using errcode = '23514';
  end if;

  if new.father_id is not null and not exists (
    select 1 from public.animals p
    where p.id = new.father_id and p.farm_id = new.farm_id and p.sex = 'macho' and p.deleted_at is null
  ) then
    raise exception 'O pai precisa ser um macho da mesma fazenda.' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger animals_guard
  before insert or update on public.animals
  for each row execute function private.guard_animal();

-- Privilégios e RLS (matriz §2.1): Admin/Master cadastram e editam; Operador só consulta.
revoke all on public.animals from anon, authenticated;
grant select on public.animals to authenticated;
grant insert (id, farm_id, code, marking_number, name, owner_id, breed_id, sex, birth_date,
              mother_id, father_id, milk_avg_l)
  on public.animals to authenticated;
grant update (marking_number, name, owner_id, breed_id, sex, birth_date, mother_id, father_id,
              milk_avg_l, deleted_at)
  on public.animals to authenticated;

alter table public.animals enable row level security;

create policy animals_select on public.animals for select to authenticated
  using (private.can_access_farm(farm_id));
create policy animals_insert on public.animals for insert to authenticated
  with check (private.can_manage_farm(farm_id));
create policy animals_update on public.animals for update to authenticated
  using (private.can_manage_farm(farm_id)) with check (private.can_manage_farm(farm_id));

select private.enable_audit('public.animals');

revoke all on function private.guard_animal() from public;
