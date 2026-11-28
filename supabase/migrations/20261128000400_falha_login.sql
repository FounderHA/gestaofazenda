-- =============================================================================
-- Etapa 5 — Registro de tentativas de login com senha errada (docs/decisoes/0005).
-- A falha acontece antes de existir sessão, então esta função aceita chamadas
-- anônimas. Para evitar abuso, há limites por e-mail e geral por minuto; acima
-- deles, a tentativa simplesmente não é gravada (sem erro, para não dar pistas).
-- =============================================================================

create or replace function public.log_failed_login(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := left(lower(btrim(coalesce(p_email, ''))), 254);
  v_por_email int;
  v_geral int;
begin
  if v_email = '' then
    return;
  end if;

  select
    count(*) filter (where details ->> 'email' = v_email),
    count(*)
  into v_por_email, v_geral
  from public.app_events
  where event_type = 'login_falhou'
    and occurred_at > now() - interval '1 minute';

  if v_por_email >= 5 or v_geral >= 30 then
    return;
  end if;

  insert into public.app_events (user_id, farm_id, event_type, details)
  values (null, null, 'login_falhou', jsonb_build_object('email', v_email));
end;
$$;
comment on function public.log_failed_login is
  'Grava em app_events uma tentativa de login que falhou (máx. 5/min por e-mail e 30/min no total).';

create index app_events_falhas_recentes on public.app_events (occurred_at)
  where event_type = 'login_falhou';

revoke all on function public.log_failed_login(text) from public;
grant execute on function public.log_failed_login(text) to anon, authenticated;
