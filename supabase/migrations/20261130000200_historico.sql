-- =============================================================================
-- Etapa 13 — Histórico (especificação §11).
--   * Admin passa a ver também os eventos sem fazenda (login, logout) das
--     pessoas que têm acesso a uma fazenda que ele administra.
--   * public.history: visão única (dados + eventos) para a tela Histórico.
--     security_invoker: o RLS das duas tabelas continua valendo.
-- =============================================================================

-- A pessoa tem acesso (ativo) a alguma fazenda que o usuário atual administra?
create or replace function private.administers_user(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.farm_members m
    where m.user_id = p_user
      and m.deleted_at is null
      and private.has_farm_role(m.farm_id, '{admin}')
  );
$$;
revoke all on function private.administers_user(uuid) from public;
grant execute on function private.administers_user(uuid) to authenticated;

drop policy app_events_select on public.app_events;
create policy app_events_select on public.app_events
  for select to authenticated
  using (
    (select private.is_master())
    or private.has_farm_role(farm_id, '{admin}')
    or (farm_id is null and user_id is not null and private.administers_user(user_id))
  );

create view public.history with (security_invoker = true) as
  select
    'dado'::text as source,
    id,
    occurred_at,
    user_id,
    farm_id,
    table_name,
    operation,
    record_id,
    old_data,
    new_data,
    null::text as event_type,
    null::jsonb as details
  from public.audit_log
  union all
  select
    'evento'::text,
    id,
    occurred_at,
    user_id,
    farm_id,
    null::text,
    null::text,
    null::uuid,
    null::jsonb,
    null::jsonb,
    event_type,
    details
  from public.app_events;
comment on view public.history is 'Histórico unificado (audit_log + app_events) para a tela Histórico. Respeita o RLS.';

revoke all on public.history from anon, authenticated;
grant select on public.history to authenticated;
