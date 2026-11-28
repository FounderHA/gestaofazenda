-- =============================================================================
-- Testes do registro de falha de login (public.log_failed_login).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
-- Só olha eventos criados por este teste (o banco pode ter outros).
create temp table antes as select coalesce(max(id), 0) as id from public.app_events;
grant select on antes to anon;
select plan(7);

-- Anônimo (ainda não logado) consegue registrar a falha.
set local role anon;
select lives_ok(
  $$select public.log_failed_login('  Fulano@Teste.LOCAL ')$$,
  'Anônimo registra uma falha de login'
);
select throws_ok(
  'select count(*) from public.app_events',
  '42501', null,
  'Anônimo não lê os eventos'
);
select lives_ok(
  $$select public.log_failed_login('')$$,
  'E-mail vazio não dá erro'
);
set local role postgres;

select is(
  (select details ->> 'email' from public.app_events where event_type = 'login_falhou' and id > (select id from antes)),
  'fulano@teste.local',
  'O e-mail é gravado em minúsculas e sem espaços'
);
select is(
  (select user_id from public.app_events where event_type = 'login_falhou' and id > (select id from antes)),
  null,
  'A falha não tem usuário'
);
select is(
  (select count(*) from public.app_events where event_type = 'login_falhou' and id > (select id from antes)),
  1::bigint,
  'E-mail vazio não é gravado'
);

-- Limite: no máximo 5 por e-mail por minuto.
set local role anon;
select public.log_failed_login('repetido@teste.local') from generate_series(1, 8);
set local role postgres;
select is(
  (select count(*) from public.app_events
    where event_type = 'login_falhou' and details ->> 'email' = 'repetido@teste.local'
      and id > (select id from antes)),
  5::bigint,
  'No máximo 5 tentativas por e-mail são gravadas por minuto'
);

select * from finish();
rollback;
