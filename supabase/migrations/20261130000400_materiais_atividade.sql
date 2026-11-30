-- =============================================================================
-- Revisão (Etapa 13B): materiais necessários para executar uma atividade.
--   * Cada material é um item do estoque da fazenda OU um texto livre.
--   * Quantidade obrigatória (> 0). No texto livre, a unidade é opcional
--     (no item do estoque, vale a unidade do item).
--   * Quem cria a atividade pode incluir materiais; alterar/remover é do
--     Admin/Master (como editar a atividade).
-- =============================================================================

create table public.task_materials (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  task_id uuid not null references public.tasks (id),
  stock_item_id uuid references public.stock_items (id),
  description text check (description is null or char_length(btrim(description)) between 1 and 120),
  unit_id uuid references public.units (id),
  quantity numeric(12,3) not null check (quantity > 0),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint task_materials_item_ou_texto check ((stock_item_id is null) <> (description is null)),
  constraint task_materials_unidade_so_texto check (stock_item_id is null or unit_id is null)
);
comment on table public.task_materials is 'Materiais necessários para executar a atividade (item do estoque ou texto livre).';
create index task_materials_tarefa on public.task_materials (task_id);
create index task_materials_fazenda on public.task_materials (farm_id);

create trigger task_materials_audit_columns
  before insert or update on public.task_materials
  for each row execute function private.set_audit_columns();

-- Mesma fazenda da atividade; item do estoque ativo e da mesma fazenda.
create or replace function private.guard_task_material()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (new.farm_id <> old.farm_id or new.task_id <> old.task_id) then
    raise exception 'O material não pode mudar de atividade.' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.tasks t where t.id = new.task_id and t.farm_id = new.farm_id
  ) then
    raise exception 'O material precisa ser da mesma fazenda da atividade.' using errcode = '23514';
  end if;
  if new.stock_item_id is not null
     and (tg_op = 'INSERT' or new.stock_item_id is distinct from old.stock_item_id)
     and not exists (
       select 1 from public.stock_items i
       where i.id = new.stock_item_id and i.farm_id = new.farm_id and i.deleted_at is null
     ) then
    raise exception 'O item precisa ser do estoque desta fazenda.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger task_materials_guard
  before insert or update on public.task_materials
  for each row execute function private.guard_task_material();

revoke all on function private.guard_task_material() from public;

revoke all on public.task_materials from anon, authenticated;
grant select, delete on public.task_materials to authenticated;
grant insert (id, farm_id, task_id, stock_item_id, description, unit_id, quantity)
  on public.task_materials to authenticated;
grant update (stock_item_id, description, unit_id, quantity) on public.task_materials to authenticated;

alter table public.task_materials enable row level security;

-- Visível junto com a atividade (o RLS de tasks vale na subconsulta).
create policy task_materials_select on public.task_materials for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id));
create policy task_materials_insert on public.task_materials for insert to authenticated
  with check (
    private.can_manage_farm(farm_id)
    or (
      private.can_access_farm(farm_id)
      and exists (
        select 1 from public.tasks t
        where t.id = task_id and t.created_by = (select auth.uid()) and t.status = 'pendente'
      )
    )
  );
create policy task_materials_update on public.task_materials for update to authenticated
  using (private.can_manage_farm(farm_id)) with check (private.can_manage_farm(farm_id));
create policy task_materials_delete on public.task_materials for delete to authenticated
  using (private.can_manage_farm(farm_id));

select private.enable_audit('public.task_materials');
