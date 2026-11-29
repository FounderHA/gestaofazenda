-- =============================================================================
-- Etapa 7C (parte 2) — Fotos dos animais.
-- Arquivos no Storage (pasta privada "fotos-animais"), caminho
--   <farm_id>/<animal_id>/<id>.webp        (foto grande, até ~1600 px)
--   <farm_id>/<animal_id>/<id>-mini.webp   (miniatura, ~320 px)
-- Comprimidas no aparelho antes do envio. Permissões pelo caminho (ADR 0003).
-- =============================================================================

-- Pasta privada (sem acesso público), só imagens, até 3 MB por arquivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-animais', 'fotos-animais', false, 3145728, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- Converte texto em uuid sem erro (caminhos inválidos viram null → acesso negado).
create or replace function private.uuid_or_null(p_texto text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p_texto::uuid;
exception when others then
  return null;
end;
$$;
grant execute on function private.uuid_or_null(text) to authenticated;

-- Quem vê a fazenda vê as fotos; Admin/Master enviam. Ninguém apaga ou troca
-- arquivos pelo app (a remoção é lógica, na tabela animal_photos).
create policy fotos_animais_ler on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos-animais'
    and private.can_access_farm(private.uuid_or_null((storage.foldername(name))[1]))
  );
create policy fotos_animais_enviar on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos-animais'
    and private.can_manage_farm(private.uuid_or_null((storage.foldername(name))[1]))
  );

-- -----------------------------------------------------------------------------
-- Registro das fotos
-- -----------------------------------------------------------------------------
create table public.animal_photos (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  animal_id uuid not null references public.animals (id),
  path text not null unique,
  thumb_path text not null unique,
  is_main boolean not null default false,
  taken_on date not null default (now() at time zone 'America/Sao_Paulo')::date,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  constraint animal_photos_caminho check (
    path like farm_id::text || '/' || animal_id::text || '/%'
    and thumb_path like farm_id::text || '/' || animal_id::text || '/%'
  )
);
comment on table public.animal_photos is 'Fotos dos animais (arquivos no Storage "fotos-animais"). Remoção lógica.';

create unique index animal_photos_uma_principal
  on public.animal_photos (animal_id) where is_main and deleted_at is null;
create index animal_photos_animal on public.animal_photos (animal_id, created_at desc) where deleted_at is null;

create trigger animal_photos_audit_columns
  before insert or update on public.animal_photos
  for each row execute function private.set_audit_columns();

-- Regras: animal da mesma fazenda; só uma principal (trocar desmarca a anterior);
-- a primeira foto vira principal; remover a principal promove a mais recente.
create or replace function private.guard_animal_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not exists (
      select 1 from public.animals a where a.id = new.animal_id and a.farm_id = new.farm_id and a.deleted_at is null
    ) then
      raise exception 'Animal não encontrado nesta fazenda.' using errcode = '23514';
    end if;
    if not exists (select 1 from public.animal_photos p where p.animal_id = new.animal_id and p.deleted_at is null) then
      new.is_main := true;
    end if;
  else
    if new.path <> old.path or new.thumb_path <> old.thumb_path or new.animal_id <> old.animal_id or new.farm_id <> old.farm_id then
      raise exception 'Arquivo e animal da foto não podem ser alterados.' using errcode = '23514';
    end if;
    if new.deleted_at is not null then
      new.is_main := false;
    end if;
  end if;

  if new.is_main then
    update public.animal_photos set is_main = false
    where animal_id = new.animal_id and id <> new.id and is_main;
  end if;
  return new;
end;
$$;

create trigger animal_photos_guard
  before insert or update on public.animal_photos
  for each row execute function private.guard_animal_photo();

create or replace function private.promote_main_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_main and new.deleted_at is not null and old.deleted_at is null then
    update public.animal_photos set is_main = true
    where id = (
      select p.id from public.animal_photos p
      where p.animal_id = new.animal_id and p.deleted_at is null and p.id <> new.id
      order by p.created_at desc limit 1
    );
  end if;
  return null;
end;
$$;

create trigger animal_photos_promover
  after update of deleted_at on public.animal_photos
  for each row execute function private.promote_main_photo();

revoke all on public.animal_photos from anon, authenticated;
grant select on public.animal_photos to authenticated;
grant insert (id, farm_id, animal_id, path, thumb_path, is_main, taken_on) on public.animal_photos to authenticated;
grant update (is_main, deleted_at) on public.animal_photos to authenticated;
alter table public.animal_photos enable row level security;

create policy animal_photos_select on public.animal_photos for select to authenticated
  using (private.can_access_farm(farm_id));
create policy animal_photos_insert on public.animal_photos for insert to authenticated
  with check (private.can_manage_farm(farm_id));
create policy animal_photos_update on public.animal_photos for update to authenticated
  using (private.can_manage_farm(farm_id)) with check (private.can_manage_farm(farm_id));

select private.enable_audit('public.animal_photos');

revoke all on function private.guard_animal_photo(), private.promote_main_photo() from public;
