-- =============================================================================
-- Etapa 10 — Leite (especificação §8).
--   milk_entries  lançamentos imutáveis do tanque:
--     producao  (+) total retirado no dia        — todos
--     venda     (−) saída por venda (zerar)      — todos
--     perda     (−) saída por perda (zerar)      — todos
--     ajuste    (±) correção, com motivo         — só Admin/Master
--   Montante = soma dos lançamentos (função milk_balance).
-- =============================================================================

create table public.milk_entries (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  kind text not null check (kind in ('producao', 'venda', 'perda', 'ajuste')),
  liters numeric(10,2) not null,
  occurred_on date not null default (now() at time zone 'America/Sao_Paulo')::date,
  notes text check (notes is null or char_length(btrim(notes)) between 1 and 500),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint milk_entries_sinal check (
    case kind
      when 'producao' then liters > 0
      when 'ajuste' then liters <> 0
      else liters < 0
    end
  ),
  constraint milk_entries_ajuste check (kind <> 'ajuste' or notes is not null),
  constraint milk_entries_limite check (abs(liters) <= 100000),
  constraint milk_entries_data check (occurred_on <= (now() at time zone 'America/Sao_Paulo')::date + 1)
);
comment on table public.milk_entries is 'Lançamentos do leite (tanque). Somente inserção; montante = soma.';
create index milk_entries_fazenda on public.milk_entries (farm_id, occurred_on desc, created_at desc);

create trigger milk_entries_audit_columns
  before insert or update on public.milk_entries
  for each row execute function private.set_audit_columns();

create trigger milk_entries_imutavel
  before update or delete on public.milk_entries
  for each row execute function private.forbid_change();

create or replace function private.guard_milk_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'ajuste' and not private.can_manage_farm(new.farm_id) then
    raise exception 'Só o Administrador faz ajuste no leite.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger milk_entries_guard
  before insert on public.milk_entries
  for each row execute function private.guard_milk_entry();

revoke all on public.milk_entries from anon, authenticated;
grant select on public.milk_entries to authenticated;
grant insert (id, farm_id, kind, liters, occurred_on, notes) on public.milk_entries to authenticated;
alter table public.milk_entries enable row level security;

create policy milk_entries_select on public.milk_entries for select to authenticated
  using (private.can_access_farm(farm_id));
create policy milk_entries_insert on public.milk_entries for insert to authenticated
  with check (private.can_access_farm(farm_id));

select private.enable_audit('public.milk_entries');

-- Montante atual do tanque (o RLS vale: quem não vê a fazenda recebe 0).
create or replace function public.milk_balance(p_farm uuid)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(liters), 0)::numeric from public.milk_entries where farm_id = p_farm;
$$;
revoke all on function public.milk_balance(uuid) from public, anon;
grant execute on function public.milk_balance(uuid) to authenticated;

revoke all on function private.guard_milk_entry() from public;
