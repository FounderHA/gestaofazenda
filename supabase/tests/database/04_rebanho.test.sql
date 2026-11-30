-- =============================================================================
-- Testes do cadastro do rebanho (animais e proprietários).
-- Rodar: npm run db:testar
-- Códigos válidos usados: DFGDYFF PQ6RF3F ZWTQHN3 DXPQ1AY ZQ1DD7W AZRQ6CJ
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(24);

create schema testes_rebanho;
grant usage on schema testes_rebanho to authenticated;
create function testes_rebanho.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_rebanho.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'master.r@teste.local'),
  ('00000000-0000-0000-0000-0000000000c2', 'admin.ra@teste.local'),
  ('00000000-0000-0000-0000-0000000000c3', 'operador.ra@teste.local'),
  ('00000000-0000-0000-0000-0000000000c4', 'admin.rb@teste.local');
update public.profiles set is_master = true where id = '00000000-0000-0000-0000-0000000000c1';
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000000d1', 'Rebanho A'),
  ('00000000-0000-0000-0000-0000000000d2', 'Rebanho B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c2', 'admin'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c3', 'operator'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c4', 'admin');

set local role authenticated;

-- ------------------------------------------------------------- Admin da A
select testes_rebanho.como('00000000-0000-0000-0000-0000000000c2');

select lives_ok(
  $$insert into public.animals (id, farm_id, code, marking_number, name, sex)
    values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', 'DFGDYFF', '101', 'Mimosa', 'femea')$$,
  'Admin cadastra uma fêmea'
);
select is(
  (select repro_status from public.animals where id = '00000000-0000-0000-0000-0000000000e1'),
  'vazia',
  'Fêmea nova começa como "vazia"'
);
select lives_ok(
  $$insert into public.animals (id, farm_id, code, sex)
    values ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000d1', 'PQ6RF3F', 'macho')$$,
  'Admin cadastra um macho sem marcação'
);
select is(
  (select repro_status from public.animals where id = '00000000-0000-0000-0000-0000000000e2'),
  null,
  'Macho não tem estado reprodutivo'
);
select throws_ok(
  $$insert into public.animals (farm_id, code, sex) values ('00000000-0000-0000-0000-0000000000d1', 'DFGDYFA', 'femea')$$,
  '23514', null,
  'Código com dígito verificador errado é recusado'
);
select throws_ok(
  $$insert into public.animals (farm_id, code, marking_number, sex) values ('00000000-0000-0000-0000-0000000000d1', 'ZWTQHN3', ' 101 ', 'femea')$$,
  '23505', null,
  'Número de marcação repetido na mesma fazenda é recusado'
);
select throws_ok(
  $$update public.animals set code = 'ZWTQHN3' where id = '00000000-0000-0000-0000-0000000000e1'$$,
  '42501', null,
  'O Código do Animal não pode ser alterado'
);
select throws_ok(
  $$update public.animals set status = 'morta' where id = '00000000-0000-0000-0000-0000000000e1'$$,
  '42501', null,
  'A situação não muda por edição direta (só por eventos)'
);
select throws_ok(
  $$insert into public.animals (farm_id, code, sex, mother_id)
    values ('00000000-0000-0000-0000-0000000000d1', 'ZWTQHN3', 'femea', '00000000-0000-0000-0000-0000000000e2')$$,
  '23514', null,
  'A mãe precisa ser fêmea'
);
select throws_ok(
  $$insert into public.animals (farm_id, code, sex, father_id)
    values ('00000000-0000-0000-0000-0000000000d1', 'ZWTQHN3', 'femea', '00000000-0000-0000-0000-0000000000e1')$$,
  '23514', null,
  'O pai precisa ser macho'
);
select lives_ok(
  $$insert into public.animals (id, farm_id, code, sex, mother_id, father_id)
    values ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000d1', 'ZWTQHN3', 'femea',
            '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2')$$,
  'Bezerra com mãe e pai da fazenda'
);
select lives_ok(
  $$update public.animals set is_matrix = true where id = '00000000-0000-0000-0000-0000000000e2'$$,
  'Admin marca um macho como matriz'
);
select is(
  (select is_matrix from public.animals where id = '00000000-0000-0000-0000-0000000000e2'),
  true,
  'Matriz gravada'
);
select throws_ok(
  $$insert into public.animals (farm_id, code, sex) values ('00000000-0000-0000-0000-0000000000d2', 'DXPQ1AY', 'femea')$$,
  '42501', null,
  'Admin da A não cadastra animal na B'
);
select throws_ok(
  $$insert into public.owners (name) values ('Outro dono')$$,
  '42501', null,
  'Admin não cadastra proprietário'
);

-- ---------------------------------------------------------- Operador da A
select testes_rebanho.como('00000000-0000-0000-0000-0000000000c3');
select is(
  (select count(*) from public.animals where farm_id = '00000000-0000-0000-0000-0000000000d1'),
  3::bigint,
  'Operador vê os animais da sua fazenda'
);
select throws_ok(
  $$insert into public.animals (farm_id, code, sex) values ('00000000-0000-0000-0000-0000000000d1', 'DXPQ1AY', 'femea')$$,
  '42501', null,
  'Operador não cadastra animal'
);
update public.animals set name = 'Trocado' where id = '00000000-0000-0000-0000-0000000000e1';

-- -------------------------------------------------------------- Admin da B
select testes_rebanho.como('00000000-0000-0000-0000-0000000000c4');
select is(
  (select count(*) from public.animals where farm_id = '00000000-0000-0000-0000-0000000000d1'),
  0::bigint,
  'Admin de outra fazenda não vê os animais da A'
);
select lives_ok(
  $$insert into public.animals (id, farm_id, code, marking_number, sex)
    values ('00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000d2', 'DXPQ1AY', '101', 'femea')$$,
  'A mesma marcação pode existir em outra fazenda'
);
select throws_ok(
  $$insert into public.animals (farm_id, code, sex) values ('00000000-0000-0000-0000-0000000000d2', 'DFGDYFF', 'macho')$$,
  '23505', null,
  'O Código do Animal é único entre todas as fazendas'
);
select throws_ok(
  $$insert into public.animals (farm_id, code, sex, mother_id)
    values ('00000000-0000-0000-0000-0000000000d2', 'ZQ1DD7W', 'femea', '00000000-0000-0000-0000-0000000000e1')$$,
  '23514', null,
  'A mãe precisa ser da mesma fazenda'
);

-- ------------------------------------------------------------------ Master
select testes_rebanho.como('00000000-0000-0000-0000-0000000000c1');
select lives_ok(
  $$insert into public.owners (name, sort_order) values ('Proprietário Teste', 9)$$,
  'Master cadastra proprietário'
);

set local role postgres;
select is(
  (select name from public.animals where id = '00000000-0000-0000-0000-0000000000e1'),
  'Mimosa',
  'A edição do Operador não teve efeito'
);
select ok(
  exists (select 1 from public.audit_log where table_name = 'animals'
          and record_id = '00000000-0000-0000-0000-0000000000e1' and operation = 'INSERT'
          and farm_id = '00000000-0000-0000-0000-0000000000d1'),
  'O cadastro do animal ficou no log, com a fazenda'
);

select * from finish();
rollback;
