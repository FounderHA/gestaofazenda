-- =============================================================================
-- Testes dos materiais da atividade (Etapa 13B).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(19);

create schema testes_mat;
grant usage on schema testes_mat to authenticated;
create function testes_mat.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_mat.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000008a1', 'admin.mat@teste.local'),
  ('00000000-0000-0000-0000-0000000008a2', 'operador.mat@teste.local'),
  ('00000000-0000-0000-0000-0000000008a3', 'admin.outra.mat@teste.local');
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000008f1', 'Materiais A'),
  ('00000000-0000-0000-0000-0000000008f2', 'Materiais B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000008f1', '00000000-0000-0000-0000-0000000008a1', 'admin'),
  ('00000000-0000-0000-0000-0000000008f1', '00000000-0000-0000-0000-0000000008a2', 'operator'),
  ('00000000-0000-0000-0000-0000000008f2', '00000000-0000-0000-0000-0000000008a3', 'admin');
insert into public.stock_items (id, farm_id, name, type_id, unit_id) values
  ('00000000-0000-0000-0000-0000000008b1', '00000000-0000-0000-0000-0000000008f1', 'Arame',
   (select id from public.stock_types order by sort_order limit 1), (select id from public.units order by sort_order limit 1)),
  ('00000000-0000-0000-0000-0000000008b2', '00000000-0000-0000-0000-0000000008f2', 'Arame B',
   (select id from public.stock_types order by sort_order limit 1), (select id from public.units order by sort_order limit 1));
insert into public.tasks (id, farm_id, title) values
  ('00000000-0000-0000-0000-0000000008c1', '00000000-0000-0000-0000-0000000008f1', 'Consertar cerca');
insert into public.tasks (id, farm_id, title, status) values
  ('00000000-0000-0000-0000-0000000008c9', '00000000-0000-0000-0000-0000000008f1', 'Já feita', 'concluida');

set local role authenticated;

-- ------------------------------------------------------------- Admin da A
select testes_mat.como('00000000-0000-0000-0000-0000000008a1');
select lives_ok(
  $$insert into public.task_materials (id, farm_id, task_id, stock_item_id, quantity)
    values ('00000000-0000-0000-0000-0000000008d1', '00000000-0000-0000-0000-0000000008f1',
            '00000000-0000-0000-0000-0000000008c1', '00000000-0000-0000-0000-0000000008b1', 50)$$,
  'Admin inclui um item do estoque com quantidade'
);
select lives_ok(
  $$insert into public.task_materials (id, farm_id, task_id, description, quantity)
    values ('00000000-0000-0000-0000-0000000008d2', '00000000-0000-0000-0000-0000000008f1',
            '00000000-0000-0000-0000-0000000008c1', 'Grampos', 2)$$,
  'Admin inclui um material escrito livremente'
);
select throws_ok(
  $$insert into public.task_materials (farm_id, task_id, quantity)
    values ('00000000-0000-0000-0000-0000000008f1', '00000000-0000-0000-0000-0000000008c1', 1)$$,
  '23514', null,
  'Precisa ser item do estoque ou texto'
);
select throws_ok(
  $$insert into public.task_materials (farm_id, task_id, stock_item_id, description, quantity)
    values ('00000000-0000-0000-0000-0000000008f1', '00000000-0000-0000-0000-0000000008c1',
            '00000000-0000-0000-0000-0000000008b1', 'Arame', 1)$$,
  '23514', null,
  'Não pode ser item e texto ao mesmo tempo'
);
select throws_ok(
  $$insert into public.task_materials (farm_id, task_id, description, quantity)
    values ('00000000-0000-0000-0000-0000000008f1', '00000000-0000-0000-0000-0000000008c1', 'Pregos', 0)$$,
  '23514', null,
  'Quantidade precisa ser maior que zero'
);
select throws_ok(
  $$insert into public.task_materials (farm_id, task_id, stock_item_id, quantity)
    values ('00000000-0000-0000-0000-0000000008f1', '00000000-0000-0000-0000-0000000008c1',
            '00000000-0000-0000-0000-0000000008b2', 1)$$,
  '23514', null,
  'Item do estoque de outra fazenda é recusado'
);
select lives_ok(
  $$update public.task_materials set quantity = 60 where id = '00000000-0000-0000-0000-0000000008d1'$$,
  'Admin altera a quantidade'
);

-- ---------------------------------------------------------- Operador da A
select testes_mat.como('00000000-0000-0000-0000-0000000008a2');
select is(
  (select count(*) from public.task_materials where task_id = '00000000-0000-0000-0000-0000000008c1'),
  2::bigint,
  'Operador vê os materiais da atividade aberta'
);
select lives_ok(
  $$insert into public.task_materials (id, farm_id, task_id, description, quantity)
    values ('00000000-0000-0000-0000-0000000008d3', '00000000-0000-0000-0000-0000000008f1',
            '00000000-0000-0000-0000-0000000008c1', 'Pregos', 1)$$,
  'Operador aponta material que falta em atividade aberta de outra pessoa'
);
select throws_ok(
  $$insert into public.task_materials (farm_id, task_id, description, quantity)
    values ('00000000-0000-0000-0000-0000000008f1', '00000000-0000-0000-0000-0000000008c9', 'Pregos', 1)$$,
  '42501', null,
  'Operador não inclui material em atividade concluída'
);
update public.task_materials set quantity = 99 where id = '00000000-0000-0000-0000-0000000008d1';
update public.task_materials set provided_at = now() where id = '00000000-0000-0000-0000-0000000008d1';
select is(
  (select provided_at from public.task_materials where id = '00000000-0000-0000-0000-0000000008d1'),
  null,
  'Operador não marca material como comprado'
);
delete from public.task_materials where id = '00000000-0000-0000-0000-0000000008d2';
select lives_ok(
  $$delete from public.task_materials where id = '00000000-0000-0000-0000-0000000008d3'$$,
  'Operador remove o material que ele mesmo apontou'
);

-- -------------------------------------------------------------- Admin da B
select testes_mat.como('00000000-0000-0000-0000-0000000008a3');
select is(
  (select count(*) from public.task_materials where farm_id = '00000000-0000-0000-0000-0000000008f1'),
  0::bigint,
  'Admin de outra fazenda não vê os materiais da A'
);

-- ------------------------------------------------------------- Admin da A
select testes_mat.como('00000000-0000-0000-0000-0000000008a1');
select lives_ok(
  $$delete from public.task_materials where id = '00000000-0000-0000-0000-0000000008d2'$$,
  'Admin remove um material'
);
select lives_ok(
  $$update public.task_materials set provided_at = now() where id = '00000000-0000-0000-0000-0000000008d1'$$,
  'Admin marca o material como comprado'
);

set local role postgres;
select is(
  (select provided_by from public.task_materials where id = '00000000-0000-0000-0000-0000000008d1'),
  '00000000-0000-0000-0000-0000000008a1'::uuid,
  'Fica registrado quem marcou como comprado'
);
select ok(
  not exists (select 1 from public.task_materials where id = '00000000-0000-0000-0000-0000000008d3'),
  'O material do Operador foi removido'
);
select is(
  (select quantity from public.task_materials where id = '00000000-0000-0000-0000-0000000008d1'),
  60::numeric,
  'A edição do Operador não teve efeito'
);
select ok(
  exists (select 1 from public.audit_log where table_name = 'task_materials'
          and record_id = '00000000-0000-0000-0000-0000000008d2' and operation = 'DELETE'),
  'A remoção ficou no log'
);

select * from finish();
rollback;
