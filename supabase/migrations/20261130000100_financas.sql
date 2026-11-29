-- =============================================================================
-- Etapa 12 — Finanças (especificação §10). Somente despesas, lançamento
-- manual, só Admin/Master da fazenda.
--   expenses  data do pagamento, mês de competência (dia 1), descrição,
--             categoria (lista fixa expense_categories) e valor.
--   Edição permitida (a auditoria guarda antes/depois); exclusão lógica com
--   motivo e sem volta.
-- =============================================================================

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  paid_on date not null,
  competence date not null,
  description text not null check (char_length(btrim(description)) between 1 and 200),
  category_id uuid not null references public.expense_categories (id),
  amount numeric(12,2) not null check (amount > 0 and amount <= 10000000),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  deleted_reason text check (deleted_reason is null or char_length(btrim(deleted_reason)) between 1 and 500),
  constraint expenses_competencia check (extract(day from competence) = 1),
  constraint expenses_exclusao check ((deleted_at is null) = (deleted_reason is null))
);
comment on table public.expenses is 'Despesas da fazenda (Finanças). Exclusão lógica com motivo.';
create index expenses_competencia on public.expenses (farm_id, competence desc) where deleted_at is null;

create trigger expenses_audit_columns
  before insert or update on public.expenses
  for each row execute function private.set_audit_columns();

create or replace function private.guard_expense()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.deleted_at is not null then
      raise exception 'Despesa excluída não pode ser alterada.' using errcode = '42501';
    end if;
    if new.farm_id <> old.farm_id then
      raise exception 'A despesa não muda de fazenda.' using errcode = '42501';
    end if;
  end if;
  if (tg_op = 'INSERT' or new.category_id <> old.category_id)
     and not exists (select 1 from public.expense_categories c where c.id = new.category_id and c.active) then
    raise exception 'Categoria inativa.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_expense() from public;

create trigger expenses_guard
  before insert or update on public.expenses
  for each row execute function private.guard_expense();

revoke all on public.expenses from anon, authenticated;
grant select on public.expenses to authenticated;
grant insert (id, farm_id, paid_on, competence, description, category_id, amount)
  on public.expenses to authenticated;
grant update (paid_on, competence, description, category_id, amount, deleted_at, deleted_reason)
  on public.expenses to authenticated;
alter table public.expenses enable row level security;

create policy expenses_select on public.expenses for select to authenticated
  using (private.can_manage_farm(farm_id));
create policy expenses_insert on public.expenses for insert to authenticated
  with check (private.can_manage_farm(farm_id));
create policy expenses_update on public.expenses for update to authenticated
  using (private.can_manage_farm(farm_id)) with check (private.can_manage_farm(farm_id));

select private.enable_audit('public.expenses');
