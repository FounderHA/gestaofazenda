-- =============================================================================
-- Etapa 3 — Log em duas camadas, imutável (docs/decisoes/0005).
--   1. audit_log  : gatilho em todas as tabelas de dados (antes/depois).
--   2. app_events : eventos do app (login, logout, cancelamentos…) via RPC.
-- Leitura: Master (tudo) e Admin (sua fazenda). Ninguém altera nem apaga.
-- =============================================================================

create table public.audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  user_id uuid,
  farm_id uuid,
  table_name text not null,
  record_id uuid,
  operation text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb
);
comment on table public.audit_log is 'Auditoria automática de alterações de dados. Somente inserção (pelo gatilho).';

create index audit_log_fazenda_data on public.audit_log (farm_id, occurred_at desc);
create index audit_log_registro on public.audit_log (table_name, record_id);

create table public.app_events (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  user_id uuid,
  farm_id uuid references public.farms (id),
  event_type text not null check (
    event_type in ('login', 'logout', 'login_falhou', 'sincronizacao', 'cancelamento', 'exclusao')
  ),
  details jsonb not null default '{}' check (pg_column_size(details) <= 4096)
);
comment on table public.app_events is 'Eventos do app que não são alteração de dados. Gravados por public.log_app_event().';

create index app_events_fazenda_data on public.app_events (farm_id, occurred_at desc);

-- -----------------------------------------------------------------------------
-- Gatilho genérico de auditoria
-- -----------------------------------------------------------------------------
create or replace function private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_row jsonb;
begin
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;

  -- Ignora UPDATE que não mudou nada além das colunas automáticas.
  if tg_op = 'UPDATE'
     and v_old - array['updated_at', 'updated_by'] = v_new - array['updated_at', 'updated_by'] then
    return null;
  end if;

  v_row := coalesce(v_new, v_old);

  insert into public.audit_log (user_id, farm_id, table_name, record_id, operation, old_data, new_data)
  values (
    auth.uid(),
    case when tg_table_name = 'farms' then (v_row ->> 'id')::uuid else (v_row ->> 'farm_id')::uuid end,
    tg_table_name,
    (v_row ->> 'id')::uuid,
    tg_op,
    v_old,
    v_new
  );
  return null;
end;
$$;

-- Ativa a auditoria numa tabela. Toda nova tabela de dados deve chamar isto
-- na própria migração: select private.enable_audit('public.minha_tabela');
create or replace function private.enable_audit(p_table regclass)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format(
    'create trigger audit_row after insert or update or delete on %s
       for each row execute function private.audit_row()',
    p_table);
end;
$$;

select private.enable_audit('public.profiles');
select private.enable_audit('public.farms');
select private.enable_audit('public.farm_members');
select private.enable_audit('public.breeds');
select private.enable_audit('public.stock_types');
select private.enable_audit('public.units');
select private.enable_audit('public.expense_categories');

-- -----------------------------------------------------------------------------
-- Imutabilidade: bloqueia UPDATE/DELETE/TRUNCATE até para o dono do banco.
-- -----------------------------------------------------------------------------
create or replace function private.forbid_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'A tabela % é imutável: registros não podem ser alterados nem apagados.', tg_table_name;
end;
$$;

create trigger audit_log_imutavel
  before update or delete on public.audit_log
  for each row execute function private.forbid_change();
create trigger audit_log_sem_truncate
  before truncate on public.audit_log
  for each statement execute function private.forbid_change();
create trigger app_events_imutavel
  before update or delete on public.app_events
  for each row execute function private.forbid_change();
create trigger app_events_sem_truncate
  before truncate on public.app_events
  for each statement execute function private.forbid_change();

-- -----------------------------------------------------------------------------
-- Registro de eventos do app
-- -----------------------------------------------------------------------------
create or replace function public.log_app_event(
  p_event_type text,
  p_farm_id uuid default null,
  p_details jsonb default '{}'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Usuário não autenticado.' using errcode = '42501';
  end if;
  if p_farm_id is not null and not private.can_access_farm(p_farm_id) then
    raise exception 'Sem acesso a esta fazenda.' using errcode = '42501';
  end if;

  insert into public.app_events (user_id, farm_id, event_type, details)
  values ((select auth.uid()), p_farm_id, p_event_type, coalesce(p_details, '{}'));
end;
$$;
comment on function public.log_app_event is 'Grava um evento do app (login, logout, cancelamento…) em app_events.';

-- -----------------------------------------------------------------------------
-- Privilégios e RLS: só leitura, só Master e Admin.
-- -----------------------------------------------------------------------------
revoke all on public.audit_log, public.app_events from anon, authenticated;
grant select on public.audit_log, public.app_events to authenticated;

revoke all on function public.log_app_event(text, uuid, jsonb) from public, anon;
grant execute on function public.log_app_event(text, uuid, jsonb) to authenticated;

alter table public.audit_log enable row level security;
alter table public.app_events enable row level security;

create policy audit_log_select on public.audit_log
  for select to authenticated
  using ((select private.is_master()) or private.has_farm_role(farm_id, '{admin}'));

create policy app_events_select on public.app_events
  for select to authenticated
  using ((select private.is_master()) or private.has_farm_role(farm_id, '{admin}'));

-- Funções internas não são executáveis por ninguém além das liberadas acima.
revoke all on all functions in schema private from public;
grant execute on function
  private.is_master(),
  private.has_farm_role(uuid, public.farm_role[]),
  private.can_access_farm(uuid),
  private.can_manage_farm(uuid),
  private.shares_farm_with(uuid)
to authenticated;
