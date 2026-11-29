-- =============================================================================
-- Testes do estoque: fornecedores, itens, movimentações, nota fiscal e o
-- vínculo da medicação com o item (especificação §9).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(27);

create schema testes_est;
grant usage on schema testes_est to authenticated;
create function testes_est.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_est.como(uuid) to authenticated;
create function testes_est.saldo(p_item uuid) returns numeric language sql security definer set search_path = '' as $$
  select quantity from public.stock_items where id = p_item;
$$;
grant execute on function testes_est.saldo(uuid) to authenticated;
create function testes_est.custo(p_item uuid) returns numeric language sql security definer set search_path = '' as $$
  select last_unit_cost from public.stock_items where id = p_item;
$$;
grant execute on function testes_est.custo(uuid) to authenticated;
create function testes_est.tipo(p_nome text) returns uuid language sql security definer set search_path = '' as $$
  select id from public.stock_types where name = p_nome;
$$;
grant execute on function testes_est.tipo(text) to authenticated;
create function testes_est.unidade(p_nome text) returns uuid language sql security definer set search_path = '' as $$
  select id from public.units where name = p_nome;
$$;
grant execute on function testes_est.unidade(text) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000005a0', 'master.est@teste.local'),
  ('00000000-0000-0000-0000-0000000005a1', 'admin.est@teste.local'),
  ('00000000-0000-0000-0000-0000000005a2', 'operador.est@teste.local'),
  ('00000000-0000-0000-0000-0000000005a3', 'admin.outra.est@teste.local');
update public.profiles set is_master = true where id = '00000000-0000-0000-0000-0000000005a0';
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000005f1', 'Estoque A'),
  ('00000000-0000-0000-0000-0000000005f2', 'Estoque B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005a1', 'admin'),
  ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005a2', 'operator'),
  ('00000000-0000-0000-0000-0000000005f2', '00000000-0000-0000-0000-0000000005a3', 'admin');
insert into public.animals (id, farm_id, code, sex) values
  ('00000000-0000-0000-0000-0000000005e1', '00000000-0000-0000-0000-0000000005f1', 'FK26PSK', 'femea');

set local role authenticated;

-- ------------------------------------------------------------- Cadastros
select testes_est.como('00000000-0000-0000-0000-0000000005a1');
select throws_ok(
  $$insert into public.suppliers (name) values ('Agro Pecuária')$$,
  '42501', null, 'Admin não cadastra fornecedor'
);
select throws_ok(
  $$insert into public.stock_items (farm_id, name, type_id, unit_id)
    values ('00000000-0000-0000-0000-0000000005f1', 'Ração', testes_est.tipo('Alimentação'), testes_est.unidade('Kg'))$$,
  '42501', null, 'Admin não cadastra item'
);

select testes_est.como('00000000-0000-0000-0000-0000000005a0');
select lives_ok(
  $$insert into public.suppliers (id, name, city) values ('00000000-0000-0000-0000-0000000005c1', 'Agro Pecuária', 'Patos')$$,
  'Master cadastra fornecedor'
);
select lives_ok(
  $$insert into public.stock_items (id, farm_id, name, type_id, unit_id, min_qty, ideal_qty)
    values ('00000000-0000-0000-0000-0000000005b1', '00000000-0000-0000-0000-0000000005f1', 'Ração 22%',
            testes_est.tipo('Alimentação'), testes_est.unidade('Kg'), 100, 500)$$,
  'Master cadastra item'
);
insert into public.stock_items (id, farm_id, name, type_id, unit_id)
  values ('00000000-0000-0000-0000-0000000005b2', '00000000-0000-0000-0000-0000000005f1', 'Ivermectina',
          testes_est.tipo('Medicação'), testes_est.unidade('Litro'));
insert into public.stock_items (id, farm_id, name, type_id, unit_id)
  values ('00000000-0000-0000-0000-0000000005b3', '00000000-0000-0000-0000-0000000005f2', 'Sal mineral',
          testes_est.tipo('Alimentação'), testes_est.unidade('Kg'));
select throws_ok(
  $$insert into public.stock_items (farm_id, name, type_id, unit_id)
    values ('00000000-0000-0000-0000-0000000005f1', ' ração 22% ', testes_est.tipo('Alimentação'), testes_est.unidade('Kg'))$$,
  '23505', null, 'Nome de item repetido na mesma fazenda é recusado'
);
select throws_ok(
  $$update public.stock_items set quantity = 999 where id = '00000000-0000-0000-0000-0000000005b1'$$,
  '42501', null, 'Saldo não se edita direto'
);

-- --------------------------------------------------------- Movimentações
select testes_est.como('00000000-0000-0000-0000-0000000005a1');
select lives_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity, unit_cost)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005b1', 'inicial', 200, 2.50)$$,
  'Admin lança estoque inicial'
);
select is(testes_est.saldo('00000000-0000-0000-0000-0000000005b1'), 200.000, 'Saldo = inicial');
select throws_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005b1', 'inicial', 10)$$,
  '23514', null, 'Estoque inicial só uma vez (antes de outras movimentações)'
);
select throws_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity, unit_cost)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005b1', 'entrada', 300, 2.80)$$,
  '23514', null, 'Entrada exige data da compra'
);
select lives_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity, unit_cost, purchase_date, supplier_id, invoice_number)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005b1', 'entrada', 300, 2.80,
            '2026-11-20', '00000000-0000-0000-0000-0000000005c1', 'NF 123')$$,
  'Admin registra entrada com fornecedor e nota'
);
select is(testes_est.saldo('00000000-0000-0000-0000-0000000005b1'), 500.000, 'Entrada soma no saldo');
select is(testes_est.custo('00000000-0000-0000-0000-0000000005b1'), 2.80, 'Custo unitário = último preço pago');
select throws_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005b1', 'ajuste', -5)$$,
  '23514', null, 'Ajuste exige motivo'
);
select lives_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity, notes)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005b1', 'ajuste', -20, 'Saco rasgado')$$,
  'Admin faz ajuste negativo com motivo'
);

select testes_est.como('00000000-0000-0000-0000-0000000005a2');
select lives_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity, notes)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005b1', 'saida', -600, 'Trato da manhã')$$,
  'Operador registra saída (mesmo deixando o saldo negativo)'
);
select is(testes_est.saldo('00000000-0000-0000-0000-0000000005b1'), -120.000, 'Saldo negativo é permitido');
select throws_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity, unit_cost, purchase_date)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005b1', 'entrada', 10, 1, '2026-11-20')$$,
  '42501', null, 'Operador não registra entrada'
);
select throws_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity, notes)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005b1', 'ajuste', 50, 'Achei')$$,
  '42501', null, 'Operador não faz ajuste'
);
select throws_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005b1', 'saida', 5)$$,
  '23514', null, 'Saída precisa diminuir o saldo'
);
select throws_ok(
  $$insert into public.stock_movements (farm_id, item_id, kind, quantity)
    values ('00000000-0000-0000-0000-0000000005f2', '00000000-0000-0000-0000-0000000005b3', 'saida', -1)$$,
  '42501', null, 'Não movimenta item de outra fazenda'
);
select throws_ok(
  $$delete from public.stock_movements$$,
  '42501', null, 'Movimentações não se apagam'
);
select is((select count(*)::int from public.stock_items), 2, 'Operador vê os itens da sua fazenda (e só deles)');

-- ------------------------------------------------------------ Nota fiscal
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('notas-fiscais', '00000000-0000-0000-0000-0000000005f1/00000000-0000-0000-0000-0000000005b1/n.jpg')$$,
  '42501', null, 'Operador não envia nota fiscal'
);
select testes_est.como('00000000-0000-0000-0000-0000000005a1');
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('notas-fiscais', '00000000-0000-0000-0000-0000000005f1/00000000-0000-0000-0000-0000000005b1/n.jpg')$$,
  'Admin envia foto da nota fiscal'
);

-- ---------------------------------------------------- Medicação com item
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, medication, dose, stock_item_id)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005e1', 'medicacao',
            '2026-11-25', 'Ivermectina', '10 ml', '00000000-0000-0000-0000-0000000005b2')$$,
  'Medicação usa remédio do estoque'
);
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, medication, stock_item_id)
    values ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-0000000005e1', 'medicacao',
            '2026-11-25', 'Sal', '00000000-0000-0000-0000-0000000005b3')$$,
  '23514', null, 'Remédio precisa ser item da mesma fazenda'
);

select * from finish();
rollback;
