-- =============================================================================
-- Etapa 8A — Atividades (tarefas da fazenda). Especificação §7 e matriz §2.1:
--   * qualquer papel cria, registra execução e sinaliza conclusão;
--   * Admin/Master confirmam, recusam, cancelam, editam e excluem;
--   * Operador vê todas as atividades ABERTAS; concluídas/canceladas só Admin/Master.
-- O status muda só por registros (task_updates, somente inserção).
-- =============================================================================

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text check (description is null or char_length(btrim(description)) between 1 and 2000),
  priority text not null default 'media' check (priority in ('baixa', 'media', 'alta', 'urgente')),
  due_date date,
  assignee_id uuid references public.profiles (id),
  animal_id uuid references public.animals (id),
  status text not null default 'pendente'
    check (status in ('pendente', 'em_andamento', 'aguardando', 'concluida', 'cancelada')),
  cancel_reason text,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz
);
comment on table public.tasks is 'Atividades da fazenda. Status muda só por task_updates.';
create index tasks_fazenda_status on public.tasks (farm_id, status) where deleted_at is null;
create index tasks_responsavel on public.tasks (assignee_id) where deleted_at is null;
create index tasks_animal on public.tasks (animal_id) where animal_id is not null;

create trigger tasks_audit_columns
  before insert or update on public.tasks
  for each row execute function private.set_audit_columns();

-- Responsável e animal precisam ser da mesma fazenda; status/motivo não mudam por edição.
create or replace function private.guard_task()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.farm_id <> old.farm_id then
    raise exception 'A fazenda da atividade não pode ser alterada.' using errcode = '23514';
  end if;
  if new.assignee_id is not null and not exists (
    select 1 from public.farm_members m
    where m.farm_id = new.farm_id and m.user_id = new.assignee_id and m.deleted_at is null
  ) and not exists (select 1 from public.profiles p where p.id = new.assignee_id and p.is_master) then
    raise exception 'O responsável precisa ter acesso a esta fazenda.' using errcode = '23514';
  end if;
  if new.animal_id is not null and not exists (
    select 1 from public.animals a where a.id = new.animal_id and a.farm_id = new.farm_id
  ) then
    raise exception 'O animal precisa ser desta fazenda.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger tasks_guard
  before insert or update on public.tasks
  for each row execute function private.guard_task();

-- -----------------------------------------------------------------------------
-- Registros da atividade (somente inserção): execuções e mudanças de status.
-- -----------------------------------------------------------------------------
create table public.task_updates (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  task_id uuid not null references public.tasks (id),
  kind text not null check (
    kind in ('execucao', 'pausa', 'conclusao', 'confirmacao', 'recusa', 'cancelamento')
  ),
  notes text check (notes is null or char_length(btrim(notes)) between 1 and 2000),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.task_updates is 'Histórico da atividade. Somente inserção; atualiza o status.';
create index task_updates_tarefa on public.task_updates (task_id, created_at desc);

create trigger task_updates_audit_columns
  before insert or update on public.task_updates
  for each row execute function private.set_audit_columns();

create trigger task_updates_imutavel
  before update or delete on public.task_updates
  for each row execute function private.forbid_change();

create or replace function private.apply_task_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tasks;
  v_admin boolean;
begin
  select * into t from public.tasks where id = new.task_id and deleted_at is null for update;
  if not found then
    raise exception 'Atividade não encontrada.' using errcode = '23503';
  end if;
  if new.farm_id <> t.farm_id then
    raise exception 'O registro precisa ser da mesma fazenda da atividade.' using errcode = '23514';
  end if;
  v_admin := private.can_manage_farm(t.farm_id);

  if new.kind in ('confirmacao', 'recusa', 'cancelamento') and not v_admin then
    raise exception 'Só o Administrador pode confirmar, recusar ou cancelar.' using errcode = '42501';
  end if;
  if new.kind in ('execucao', 'recusa', 'cancelamento') and new.notes is null then
    raise exception 'Descreva o que foi feito ou o motivo.' using errcode = '23514';
  end if;

  case new.kind
    when 'execucao' then
      if t.status not in ('pendente', 'em_andamento') then
        raise exception 'Só dá para registrar execução em atividade pendente ou em andamento.' using errcode = '23514';
      end if;
      update public.tasks set status = 'em_andamento' where id = t.id;
    when 'pausa' then
      if t.status <> 'em_andamento' then
        raise exception 'Só atividade em andamento pode voltar para pendente.' using errcode = '23514';
      end if;
      update public.tasks set status = 'pendente' where id = t.id;
    when 'conclusao' then
      if t.status not in ('pendente', 'em_andamento') then
        raise exception 'Esta atividade não pode ser marcada como concluída agora.' using errcode = '23514';
      end if;
      update public.tasks set status = 'aguardando' where id = t.id;
    when 'confirmacao' then
      if t.status <> 'aguardando' then
        raise exception 'Só atividade aguardando confirmação pode ser confirmada.' using errcode = '23514';
      end if;
      update public.tasks set status = 'concluida' where id = t.id;
    when 'recusa' then
      if t.status <> 'aguardando' then
        raise exception 'Só atividade aguardando confirmação pode ser recusada.' using errcode = '23514';
      end if;
      update public.tasks set status = 'pendente' where id = t.id;
    when 'cancelamento' then
      if t.status not in ('pendente', 'em_andamento', 'aguardando') then
        raise exception 'Só atividade aberta pode ser cancelada.' using errcode = '23514';
      end if;
      update public.tasks set status = 'cancelada', cancel_reason = new.notes where id = t.id;
  end case;

  return new;
end;
$$;

create trigger task_updates_aplicar
  before insert on public.task_updates
  for each row execute function private.apply_task_update();

-- -----------------------------------------------------------------------------
-- Privilégios e RLS
-- -----------------------------------------------------------------------------
revoke all on public.tasks, public.task_updates from anon, authenticated;

grant select on public.tasks to authenticated;
grant insert (id, farm_id, title, description, priority, due_date, assignee_id, animal_id)
  on public.tasks to authenticated;
grant update (title, description, priority, due_date, assignee_id, animal_id, deleted_at)
  on public.tasks to authenticated;

grant select on public.task_updates to authenticated;
grant insert (id, farm_id, task_id, kind, notes) on public.task_updates to authenticated;

alter table public.tasks enable row level security;
alter table public.task_updates enable row level security;

-- Admin/Master veem tudo da fazenda; Operador vê só as abertas.
create policy tasks_select on public.tasks for select to authenticated
  using (
    private.can_manage_farm(farm_id)
    or (private.has_farm_role(farm_id) and status in ('pendente', 'em_andamento', 'aguardando') and deleted_at is null)
  );
create policy tasks_insert on public.tasks for insert to authenticated
  with check (private.can_access_farm(farm_id));
create policy tasks_update on public.tasks for update to authenticated
  using (private.can_manage_farm(farm_id)) with check (private.can_manage_farm(farm_id));

-- Registros: visíveis junto com a atividade (o RLS de tasks vale na subconsulta).
create policy task_updates_select on public.task_updates for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id));
create policy task_updates_insert on public.task_updates for insert to authenticated
  with check (private.can_access_farm(farm_id));

select private.enable_audit('public.tasks');
select private.enable_audit('public.task_updates');

revoke all on function private.guard_task(), private.apply_task_update() from public;
