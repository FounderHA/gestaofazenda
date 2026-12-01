-- =============================================================================
-- Revisão (Etapa 13B): o Operador também aponta material que falta.
--   * Qualquer pessoa da fazenda inclui material em atividade pendente ou em
--     andamento (quem executa percebe o que falta).
--   * Quem incluiu pode remover o seu enquanto não foi comprado.
--   * Admin/Master marcam o material como comprado (provided_at), o que tira
--     a pendência do Início.
-- =============================================================================

alter table public.task_materials
  add column provided_at timestamptz,
  add column provided_by uuid;
comment on column public.task_materials.provided_at is 'Quando o material foi providenciado (comprado). Null = falta.';

grant update (provided_at) on public.task_materials to authenticated;

-- Quem marcou como comprado é sempre o usuário atual.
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
  if tg_op = 'INSERT' then
    new.provided_at := null;
    new.provided_by := null;
  elsif new.provided_at is distinct from old.provided_at then
    new.provided_by := case when new.provided_at is null then null else auth.uid() end;
  else
    new.provided_by := old.provided_by;
  end if;
  return new;
end;
$$;

drop policy task_materials_insert on public.task_materials;
create policy task_materials_insert on public.task_materials for insert to authenticated
  with check (
    private.can_manage_farm(farm_id)
    or (
      private.can_access_farm(farm_id)
      and exists (
        select 1 from public.tasks t
        where t.id = task_id and t.status in ('pendente', 'em_andamento') and t.deleted_at is null
      )
    )
  );

drop policy task_materials_delete on public.task_materials;
create policy task_materials_delete on public.task_materials for delete to authenticated
  using (
    private.can_manage_farm(farm_id)
    or (created_by = (select auth.uid()) and provided_at is null and private.can_access_farm(farm_id))
  );
