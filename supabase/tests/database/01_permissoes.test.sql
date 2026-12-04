-- =============================================================================
-- Testes de permissão (RLS) — docs/decisoes/0003 e especificação §2.1.
-- Rodar: npm run db:testar
--
-- Cenário:
--   M  = Master (sem vínculo com fazenda)
--   A  = Admin da Fazenda A        O = Operador da Fazenda A
--   B  = Admin da Fazenda B        X = usuário sem fazenda
-- =============================================================================
begin;
-- Na nuvem o CLI entra com um usuário próprio (cli_login_postgres); assumimos
-- o papel postgres, igual ao banco local, para preparar o cenário.
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(43);

-- ---------------------------------------------------------------- preparação
create schema testes;
grant usage on schema testes to authenticated, anon;

-- Troca o usuário "logado" (o papel continua authenticated).
create function testes.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'master@teste.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'admin.a@teste.local'),
  ('00000000-0000-0000-0000-0000000000a3', 'operador.a@teste.local'),
  ('00000000-0000-0000-0000-0000000000a4', 'admin.b@teste.local'),
  ('00000000-0000-0000-0000-0000000000a5', 'sem.fazenda@teste.local');

update public.profiles set is_master = true where id = '00000000-0000-0000-0000-0000000000a1';

insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000000f1', 'Fazenda A'),
  ('00000000-0000-0000-0000-0000000000f2', 'Fazenda B');

insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a2', 'admin'),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a3', 'operator'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000a4', 'admin');

-- Total real de fazendas (visto pelo dono do banco), para comparar com o Master.
create table testes.total_fazendas as select count(*) as total from public.farms;
grant select on testes.total_fazendas to authenticated;

-- ------------------------------------------------------------------ estrutura
select is(
  (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity),
  0::bigint,
  'RLS está ativo em todas as tabelas do schema public'
);
select is(
  (select count(*) from public.profiles where id::text like '00000000-0000-0000-0000-0000000000a_'),
  5::bigint,
  'Criar a conta no Auth cria o perfil automaticamente'
);
select is(
  (select count(*) from public.breeds),
  7::bigint,
  'Raças iniciais cadastradas'
);
select is(
  (select array_agg(name order by sort_order) from public.units),
  array['Kg', 'Litro', 'Metro', 'Unidade'],
  'Unidades iniciais cadastradas'
);

-- ---------------------------------------------------------------------- anônimo
set local role anon;
select throws_ok(
  'select count(*) from public.farms',
  '42501', null,
  'Anônimo não acessa fazendas'
);
select throws_ok(
  $$select public.log_app_event('login')$$,
  '42501', null,
  'Anônimo não grava eventos'
);
set local role postgres;

-- ----------------------------------------------------------------------- Master
set local role authenticated;
select testes.como('00000000-0000-0000-0000-0000000000a1');

select is(
  (select count(*) from public.farms),
  (select total from testes.total_fazendas),
  'Master vê todas as fazendas'
);
select is(
  (select count(*) from public.farms where id in ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2')),
  2::bigint,
  'Master vê as fazendas A e B (sem ser membro delas)'
);
select lives_ok(
  $$insert into public.farms (id, name) values ('00000000-0000-0000-0000-0000000000f3', 'Fazenda C')$$,
  'Master cria fazenda'
);
select is(
  (select created_by from public.farms where id = '00000000-0000-0000-0000-0000000000f3'),
  '00000000-0000-0000-0000-0000000000a1'::uuid,
  'created_by é preenchido pelo banco com o usuário logado'
);
select lives_ok(
  $$insert into public.farm_members (farm_id, user_id, role)
    values ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000a5', 'operator')$$,
  'Master vincula usuário a fazenda'
);
select lives_ok(
  $$insert into public.breeds (name, sort_order) values ('Guzerá', 8)$$,
  'Master cadastra item em lista fixa'
);
select throws_ok(
  $$update public.audit_log set table_name = 'x'$$,
  '42501', null,
  'Nem o Master altera o audit_log'
);
select throws_ok(
  $$delete from public.audit_log$$,
  '42501', null,
  'Nem o Master apaga o audit_log'
);
select throws_ok(
  $$update public.profiles set is_master = false where id = '00000000-0000-0000-0000-0000000000a1'$$,
  '42501', null,
  'A marca de Master não muda pelo app (nem pelo próprio Master)'
);

-- --------------------------------------------------------------- Admin da A
select testes.como('00000000-0000-0000-0000-0000000000a2');

select results_eq(
  'select name from public.farms order by name',
  array['Fazenda A'],
  'Admin vê só a sua fazenda'
);
select throws_ok(
  $$insert into public.farms (name) values ('Fazenda do Admin')$$,
  '42501', null,
  'Admin não cria fazenda'
);
select lives_ok(
  $$update public.farms set milking_weekdays = '{1,2,3,4,5,6}' where id = '00000000-0000-0000-0000-0000000000f1'$$,
  'Admin altera os dias de ordenha da sua fazenda'
);
select throws_ok(
  $$update public.farms set name = 'Outro nome' where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '42501', null,
  'Admin não renomeia a fazenda'
);
select throws_ok(
  $$update public.farms set has_milk_tank = false where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '42501', null,
  'Admin não muda o tanque de leite (só o Master)'
);
update public.farms set milking_weekdays = '{0}' where id = '00000000-0000-0000-0000-0000000000f2';
select is(
  (select count(*) from public.farm_members),
  2::bigint,
  'Admin vê os vínculos da sua fazenda (e não os da outra)'
);
select throws_ok(
  $$insert into public.farm_members (farm_id, user_id, role)
    values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a5', 'operator')$$,
  '42501', null,
  'Admin não vincula usuários'
);
select throws_ok(
  $$update public.profiles set is_master = true where id = '00000000-0000-0000-0000-0000000000a2'$$,
  '42501', null,
  'Admin não consegue virar Master'
);
select lives_ok(
  $$update public.profiles set full_name = 'Admin A', theme = 'escuro' where id = '00000000-0000-0000-0000-0000000000a2'$$,
  'Usuário altera o próprio nome e preferências'
);
select results_eq(
  $$select id from public.profiles where id::text like '00000000-0000-0000-0000-0000000000a_' order by id$$,
  array[
    '00000000-0000-0000-0000-0000000000a1'::uuid,
    '00000000-0000-0000-0000-0000000000a2'::uuid,
    '00000000-0000-0000-0000-0000000000a3'::uuid
  ],
  'Admin vê o próprio perfil, os colegas da fazenda e o Master'
);
select ok(
  (select count(*) from public.audit_log where farm_id = '00000000-0000-0000-0000-0000000000f1') > 0,
  'Admin lê o log da sua fazenda'
);
select is(
  (select count(*) from public.audit_log where farm_id = '00000000-0000-0000-0000-0000000000f2'),
  0::bigint,
  'Admin não lê o log de outra fazenda'
);
select is(
  (select user_id from public.audit_log
    where table_name = 'farms' and operation = 'UPDATE'
      and record_id = '00000000-0000-0000-0000-0000000000f1'
    order by id desc limit 1),
  '00000000-0000-0000-0000-0000000000a2'::uuid,
  'O log registra quem alterou'
);

-- ------------------------------------------------------------ Operador da A
select testes.como('00000000-0000-0000-0000-0000000000a3');

select results_eq(
  'select name from public.farms',
  array['Fazenda A'],
  'Operador vê a sua fazenda'
);
update public.farms set milking_weekdays = '{0}' where id = '00000000-0000-0000-0000-0000000000f1';
select is((select count(*) from public.audit_log), 0::bigint, 'Operador não lê o log');
select is((select count(*) from public.breeds), 8::bigint, 'Operador lê as listas fixas');
select throws_ok(
  $$insert into public.breeds (name) values ('Sindi')$$,
  '42501', null,
  'Operador não cadastra em lista fixa'
);
select lives_ok(
  $$select public.log_app_event('logout', '00000000-0000-0000-0000-0000000000f1', '{"origem":"teste"}')$$,
  'Operador grava evento na sua fazenda'
);
select throws_ok(
  $$select public.log_app_event('logout', '00000000-0000-0000-0000-0000000000f2')$$,
  '42501', null,
  'Operador não grava evento em outra fazenda'
);
select is((select count(*) from public.app_events), 0::bigint, 'Operador não lê os eventos');

-- --------------------------------------------------------------- Admin da B
select testes.como('00000000-0000-0000-0000-0000000000a4');

select results_eq(
  'select name from public.farms',
  array['Fazenda B'],
  'Admin da B vê só a Fazenda B'
);
select is((select count(*) from public.app_events), 0::bigint, 'Admin da B não vê eventos da A');

-- -------------------------------------------------------------- sem fazenda
-- (X foi vinculado à Fazenda C pelo Master; aqui testamos um usuário sem
--  vínculo usando um ID que não existe em nenhuma fazenda.)
select testes.como('00000000-0000-0000-0000-0000000000ff');
select is((select count(*) from public.farms), 0::bigint, 'Usuário sem vínculo não vê fazendas');
select is((select count(*) from public.farm_members), 0::bigint, 'Usuário sem vínculo não vê vínculos');

-- ------------------------------------------------- verificação como dono (postgres)
set local role postgres;

select is(
  (select milking_weekdays from public.farms where id = '00000000-0000-0000-0000-0000000000f1'),
  '{1,2,3,4,5,6}'::smallint[],
  'A tentativa do Operador de mudar a ordenha não teve efeito'
);
select is(
  (select milking_weekdays from public.farms where id = '00000000-0000-0000-0000-0000000000f2'),
  '{0,1,2,3,4,5,6}'::smallint[],
  'A tentativa do Admin da A de mudar a Fazenda B não teve efeito'
);
select is(
  (select count(*) from public.app_events
    where event_type = 'logout' and user_id = '00000000-0000-0000-0000-0000000000a3'),
  1::bigint,
  'O evento do Operador foi gravado'
);
select throws_ok(
  $$delete from public.audit_log$$,
  'P0001', null,
  'O audit_log é imutável até para o dono do banco'
);

select * from finish();
rollback;
