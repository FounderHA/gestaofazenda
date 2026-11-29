-- =============================================================================
-- Etapa 8B — Fotos nas execuções das atividades.
-- Arquivos no Storage (pasta privada "fotos-atividades"), caminho
--   <farm_id>/<task_id>/<id>.jpg        (foto grande, até ~1600 px)
--   <farm_id>/<task_id>/<id>-mini.jpg   (miniatura, ~320 px)
-- Comprimidas no aparelho. Cada foto pertence a um registro (task_updates).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-atividades', 'fotos-atividades', false, 3145728, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- Vê os arquivos quem vê a atividade (o RLS de tasks vale na subconsulta:
-- o Operador não vê fotos de atividades fechadas). Envia quem tem acesso à
-- fazenda, numa atividade aberta. Ninguém apaga ou troca arquivos pelo app.
create policy fotos_atividades_ler on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos-atividades'
    and exists (
      select 1 from public.tasks t
      where t.id = private.uuid_or_null((storage.foldername(name))[2])
        and t.farm_id = private.uuid_or_null((storage.foldername(name))[1])
    )
  );
create policy fotos_atividades_enviar on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos-atividades'
    and private.can_access_farm(private.uuid_or_null((storage.foldername(name))[1]))
    and exists (
      select 1 from public.tasks t
      where t.id = private.uuid_or_null((storage.foldername(name))[2])
        and t.farm_id = private.uuid_or_null((storage.foldername(name))[1])
        and t.status in ('pendente', 'em_andamento', 'aguardando')
        and t.deleted_at is null
    )
  );

-- -----------------------------------------------------------------------------
-- Registro das fotos
-- -----------------------------------------------------------------------------
create table public.task_photos (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  task_id uuid not null references public.tasks (id),
  update_id uuid not null references public.task_updates (id),
  path text not null unique,
  thumb_path text not null unique,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  constraint task_photos_caminho check (
    path like farm_id::text || '/' || task_id::text || '/%'
    and thumb_path like farm_id::text || '/' || task_id::text || '/%'
  )
);
comment on table public.task_photos is 'Fotos dos registros das atividades (Storage "fotos-atividades"). Remoção lógica.';
create index task_photos_registro on public.task_photos (update_id) where deleted_at is null;
create index task_photos_tarefa on public.task_photos (task_id) where deleted_at is null;

create trigger task_photos_audit_columns
  before insert or update on public.task_photos
  for each row execute function private.set_audit_columns();

-- Regras: o registro é da mesma atividade e fazenda, é uma execução e foi
-- feito por quem está anexando a foto. Arquivo e vínculos não mudam depois.
create or replace function private.guard_task_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.task_updates;
begin
  if tg_op = 'INSERT' then
    select * into r from public.task_updates where id = new.update_id;
    if not found or r.task_id <> new.task_id or r.farm_id <> new.farm_id then
      raise exception 'Registro não encontrado nesta atividade.' using errcode = '23514';
    end if;
    if r.kind <> 'execucao' then
      raise exception 'Fotos só podem ser anexadas a uma execução.' using errcode = '23514';
    end if;
    if r.created_by is distinct from auth.uid() then
      raise exception 'Só quem registrou a execução pode anexar fotos.' using errcode = '42501';
    end if;
  elsif new.path <> old.path or new.thumb_path <> old.thumb_path or new.update_id <> old.update_id
     or new.task_id <> old.task_id or new.farm_id <> old.farm_id then
    raise exception 'Arquivo e registro da foto não podem ser alterados.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger task_photos_guard
  before insert or update on public.task_photos
  for each row execute function private.guard_task_photo();

revoke all on public.task_photos from anon, authenticated;
grant select on public.task_photos to authenticated;
grant insert (id, farm_id, task_id, update_id, path, thumb_path) on public.task_photos to authenticated;
grant update (deleted_at) on public.task_photos to authenticated;
alter table public.task_photos enable row level security;

-- Visíveis junto com a atividade; quem acessa a fazenda anexa; Admin/Master removem.
create policy task_photos_select on public.task_photos for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id));
create policy task_photos_insert on public.task_photos for insert to authenticated
  with check (private.can_access_farm(farm_id));
create policy task_photos_update on public.task_photos for update to authenticated
  using (private.can_manage_farm(farm_id)) with check (private.can_manage_farm(farm_id));

select private.enable_audit('public.task_photos');

revoke all on function private.guard_task_photo() from public;
