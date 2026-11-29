-- =============================================================================
-- Testes do leite: lançamentos, montante, zerar e ajuste (especificação §8).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

create schema testes_lei;
grant usage on schema testes_lei to authenticated;
create function testes_lei.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_lei.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000006a1', 'admin.lei@teste.local'),
  ('00000000-0000-0000-0000-0000000006a2', 'operador.lei@teste.local'),
  ('00000000-0000-0000-0000-0000000006a3', 'admin.outra.lei@teste.local');
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000006f1', 'Leite A'),
  ('00000000-0000-0000-0000-0000000006f2', 'Leite B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000006f1', '00000000-0000-0000-0000-0000000006a1', 'admin'),
  ('00000000-0000-0000-0000-0000000006f1', '00000000-0000-0000-0000-0000000006a2', 'operator'),
  ('00000000-0000-0000-0000-0000000006f2', '00000000-0000-0000-0000-0000000006a3', 'admin');

set local role authenticated;

-- ------------------------------------------------------------- Operador
select testes_lei.como('00000000-0000-0000-0000-0000000006a2');
select lives_ok(
  $$insert into public.milk_entries (farm_id, kind, liters) values ('00000000-0000-0000-0000-0000000006f1', 'producao', 320.5)$$,
  'Operador lança a produção do dia'
);
select lives_ok(
  $$insert into public.milk_entries (farm_id, kind, liters, occurred_on)
    values ('00000000-0000-0000-0000-0000000006f1', 'producao', 300, current_date - 1)$$,
  'Operador lança produção de um dia anterior'
);
select is(public.milk_balance('00000000-0000-0000-0000-0000000006f1'), 620.50, 'Montante soma as produções');
select throws_ok(
  $$insert into public.milk_entries (farm_id, kind, liters) values ('00000000-0000-0000-0000-0000000006f1', 'producao', -10)$$,
  '23514', null, 'Produção precisa ser positiva'
);
select throws_ok(
  $$insert into public.milk_entries (farm_id, kind, liters, occurred_on)
    values ('00000000-0000-0000-0000-0000000006f1', 'producao', 10, current_date + 5)$$,
  '23514', null, 'Produção não pode ser no futuro'
);
select lives_ok(
  $$insert into public.milk_entries (farm_id, kind, liters) values ('00000000-0000-0000-0000-0000000006f1', 'venda', -600)$$,
  'Operador zera o montante por venda'
);
select lives_ok(
  $$insert into public.milk_entries (farm_id, kind, liters, notes)
    values ('00000000-0000-0000-0000-0000000006f1', 'perda', -20.5, 'Leite azedou')$$,
  'Operador registra perda'
);
select is(public.milk_balance('00000000-0000-0000-0000-0000000006f1'), 0.00, 'Montante zerado');
select throws_ok(
  $$insert into public.milk_entries (farm_id, kind, liters) values ('00000000-0000-0000-0000-0000000006f1', 'venda', 50)$$,
  '23514', null, 'Venda precisa diminuir o montante'
);
select throws_ok(
  $$insert into public.milk_entries (farm_id, kind, liters, notes)
    values ('00000000-0000-0000-0000-0000000006f1', 'ajuste', 5, 'Errei')$$,
  '42501', null, 'Operador não faz ajuste'
);
select throws_ok(
  $$delete from public.milk_entries$$,
  '42501', null, 'Lançamentos não se apagam'
);
select throws_ok(
  $$insert into public.milk_entries (farm_id, kind, liters) values ('00000000-0000-0000-0000-0000000006f2', 'producao', 10)$$,
  '42501', null, 'Não lança leite em outra fazenda'
);

-- ---------------------------------------------------------------- Admin
select testes_lei.como('00000000-0000-0000-0000-0000000006a1');
select throws_ok(
  $$insert into public.milk_entries (farm_id, kind, liters) values ('00000000-0000-0000-0000-0000000006f1', 'ajuste', 5)$$,
  '23514', null, 'Ajuste exige motivo'
);
select lives_ok(
  $$insert into public.milk_entries (farm_id, kind, liters, notes)
    values ('00000000-0000-0000-0000-0000000006f1', 'ajuste', 12, 'Faltou lançar a tarde de ontem')$$,
  'Admin faz ajuste com motivo'
);
select is(public.milk_balance('00000000-0000-0000-0000-0000000006f1'), 12.00, 'Ajuste entra no montante');

select testes_lei.como('00000000-0000-0000-0000-0000000006a3');
select is(public.milk_balance('00000000-0000-0000-0000-0000000006f1'), 0::numeric, 'Outra fazenda não vê o montante');

select * from finish();
rollback;
