-- =============================================================================
-- Testes do leite: correção de produção lançada errada.
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

create schema testes_corr;
grant usage on schema testes_corr to authenticated;
create function testes_corr.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_corr.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000da1', 'admin.corr@teste.local'),
  ('00000000-0000-0000-0000-000000000da2', 'operador.corr@teste.local');
insert into public.farms (id, name) values ('00000000-0000-0000-0000-000000000df1', 'Correção A');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000df1', '00000000-0000-0000-0000-000000000da1', 'admin'),
  ('00000000-0000-0000-0000-000000000df1', '00000000-0000-0000-0000-000000000da2', 'operator');
-- Produção lançada errada (1.000 em vez de 100) dois dias atrás, e uma venda.
insert into public.milk_entries (id, farm_id, kind, liters, occurred_on) values
  ('00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-000000000df1', 'producao', 1000, current_date - 2),
  ('00000000-0000-0000-0000-000000000d02', '00000000-0000-0000-0000-000000000df1', 'venda', -50, current_date);

set local role authenticated;

select testes_corr.como('00000000-0000-0000-0000-000000000da2');
select throws_ok(
  $$insert into public.milk_entries (farm_id, kind, liters, corrects_id)
    values ('00000000-0000-0000-0000-000000000df1', 'correcao', -900, '00000000-0000-0000-0000-000000000d01')$$,
  '42501', 'Só o Administrador corrige lançamentos do leite.',
  'Operador não corrige'
);

select testes_corr.como('00000000-0000-0000-0000-000000000da1');
select throws_ok(
  $$insert into public.milk_entries (farm_id, kind, liters, corrects_id)
    values ('00000000-0000-0000-0000-000000000df1', 'correcao', -900, '00000000-0000-0000-0000-000000000d02')$$,
  '23514', 'Só dá para corrigir um lançamento de produção desta fazenda.',
  'Só corrige produção (venda não)'
);
select throws_ok(
  $$insert into public.milk_entries (farm_id, kind, liters, corrects_id)
    values ('00000000-0000-0000-0000-000000000df1', 'correcao', -1001, '00000000-0000-0000-0000-000000000d01')$$,
  '23514', 'A produção corrigida não pode ficar negativa.',
  'Produção corrigida não fica negativa'
);
select throws_ok(
  $$insert into public.milk_entries (farm_id, kind, liters)
    values ('00000000-0000-0000-0000-000000000df1', 'correcao', -900)$$,
  '23514', null,
  'Correção precisa dizer qual produção corrige'
);
select lives_ok(
  $$insert into public.milk_entries (farm_id, kind, liters, corrects_id)
    values ('00000000-0000-0000-0000-000000000df1', 'correcao', -900, '00000000-0000-0000-0000-000000000d01')$$,
  'Admin corrige 1.000 para 100'
);
select is(
  (select occurred_on from public.milk_entries where kind = 'correcao' and corrects_id = '00000000-0000-0000-0000-000000000d01'),
  current_date - 2,
  'Correção fica no mesmo dia da produção'
);
select is(public.milk_balance('00000000-0000-0000-0000-000000000df1'), 50.00, 'Montante corrigido (100 − 50)');
select lives_ok(
  $$insert into public.milk_entries (farm_id, kind, liters, corrects_id)
    values ('00000000-0000-0000-0000-000000000df1', 'correcao', 20, '00000000-0000-0000-0000-000000000d01')$$,
  'Corrige de novo (100 para 120)'
);
select is(
  (select sum(liters) from public.milk_entries
   where id = '00000000-0000-0000-0000-000000000d01' or corrects_id = '00000000-0000-0000-0000-000000000d01'),
  120.00,
  'Produção do dia = original + correções'
);
select throws_ok(
  $$update public.milk_entries set liters = 100 where id = '00000000-0000-0000-0000-000000000d01'$$,
  null, null,
  'O lançamento original continua sem poder ser alterado'
);

select * from finish();
rollback;
