-- =============================================================================
-- Testes das finanças: despesas só para Admin/Master, competência, edição e
-- exclusão lógica (especificação §10).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

create schema testes_fin;
grant usage on schema testes_fin to authenticated;
create function testes_fin.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_fin.como(uuid) to authenticated;
create function testes_fin.categoria(p_nome text) returns uuid language sql security definer set search_path = '' as $$
  select id from public.expense_categories where name = p_nome;
$$;
grant execute on function testes_fin.categoria(text) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000007a0', 'master.fin@teste.local'),
  ('00000000-0000-0000-0000-0000000007a1', 'admin.fin@teste.local'),
  ('00000000-0000-0000-0000-0000000007a2', 'operador.fin@teste.local'),
  ('00000000-0000-0000-0000-0000000007a3', 'admin.outra.fin@teste.local');
update public.profiles set is_master = true where id = '00000000-0000-0000-0000-0000000007a0';
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000007f1', 'Finanças A'),
  ('00000000-0000-0000-0000-0000000007f2', 'Finanças B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000007f1', '00000000-0000-0000-0000-0000000007a1', 'admin'),
  ('00000000-0000-0000-0000-0000000007f1', '00000000-0000-0000-0000-0000000007a2', 'operator'),
  ('00000000-0000-0000-0000-0000000007f2', '00000000-0000-0000-0000-0000000007a3', 'admin');
insert into public.expense_categories (id, name, active) values
  ('00000000-0000-0000-0000-0000000007c9', 'Categoria antiga', false);

set local role authenticated;

-- ---------------------------------------------------------------- Admin
select testes_fin.como('00000000-0000-0000-0000-0000000007a1');
select lives_ok(
  $$insert into public.expenses (id, farm_id, paid_on, competence, description, category_id, amount)
    values ('00000000-0000-0000-0000-0000000007e1', '00000000-0000-0000-0000-0000000007f1', '2026-11-05',
            '2026-10-01', 'Conta de luz de outubro', testes_fin.categoria('Energia'), 1250.75)$$,
  'Admin lança despesa'
);
select throws_ok(
  $$insert into public.expenses (farm_id, paid_on, competence, description, category_id, amount)
    values ('00000000-0000-0000-0000-0000000007f1', '2026-11-05', '2026-10-15', 'Diesel',
            testes_fin.categoria('Combustível'), 300)$$,
  '23514', null, 'Competência precisa ser o dia 1 do mês'
);
select throws_ok(
  $$insert into public.expenses (farm_id, paid_on, competence, description, category_id, amount)
    values ('00000000-0000-0000-0000-0000000007f1', '2026-11-05', '2026-11-01', 'Diesel',
            testes_fin.categoria('Combustível'), 0)$$,
  '23514', null, 'Valor precisa ser positivo'
);
select throws_ok(
  $$insert into public.expenses (farm_id, paid_on, competence, description, category_id, amount)
    values ('00000000-0000-0000-0000-0000000007f1', '2026-11-05', '2026-11-01', 'Velho',
            '00000000-0000-0000-0000-0000000007c9', 10)$$,
  '23514', null, 'Categoria inativa é recusada'
);
select throws_ok(
  $$insert into public.expenses (farm_id, paid_on, competence, description, category_id, amount)
    values ('00000000-0000-0000-0000-0000000007f2', '2026-11-05', '2026-11-01', 'Diesel',
            testes_fin.categoria('Combustível'), 10)$$,
  '42501', null, 'Admin não lança despesa em outra fazenda'
);
select lives_ok(
  $$update public.expenses set amount = 1300, description = 'Conta de luz (corrigida)'
    where id = '00000000-0000-0000-0000-0000000007e1'$$,
  'Admin corrige a despesa'
);
select is(
  (select amount from public.expenses where id = '00000000-0000-0000-0000-0000000007e1'),
  1300.00, 'Valor corrigido'
);
select throws_ok(
  $$update public.expenses set deleted_at = now() where id = '00000000-0000-0000-0000-0000000007e1'$$,
  '23514', null, 'Exclusão exige motivo'
);
select throws_ok(
  $$delete from public.expenses where id = '00000000-0000-0000-0000-0000000007e1'$$,
  '42501', null, 'Despesa não se apaga de verdade'
);
select lives_ok(
  $$update public.expenses set deleted_at = now(), deleted_reason = 'Lançada em dobro'
    where id = '00000000-0000-0000-0000-0000000007e1'$$,
  'Admin exclui com motivo'
);
select throws_ok(
  $$update public.expenses set deleted_at = null, deleted_reason = null
    where id = '00000000-0000-0000-0000-0000000007e1'$$,
  '42501', null, 'Despesa excluída não volta nem se altera'
);

-- ------------------------------------------------------------- Operador
select testes_fin.como('00000000-0000-0000-0000-0000000007a2');
select is((select count(*)::int from public.expenses), 0, 'Operador não vê despesas');
select throws_ok(
  $$insert into public.expenses (farm_id, paid_on, competence, description, category_id, amount)
    values ('00000000-0000-0000-0000-0000000007f1', '2026-11-05', '2026-11-01', 'Diesel',
            testes_fin.categoria('Combustível'), 10)$$,
  '42501', null, 'Operador não lança despesa'
);

-- ---------------------------------------------------- Outra fazenda / Master
select testes_fin.como('00000000-0000-0000-0000-0000000007a3');
select is((select count(*)::int from public.expenses), 0, 'Admin de outra fazenda não vê');

select testes_fin.como('00000000-0000-0000-0000-0000000007a0');
select lives_ok(
  $$insert into public.expenses (farm_id, paid_on, competence, description, category_id, amount)
    values ('00000000-0000-0000-0000-0000000007f2', '2026-11-10', '2026-11-01', 'Vacinas',
            testes_fin.categoria('Veterinário'), 480.40)$$,
  'Master lança em qualquer fazenda'
);
select is(
  (select count(*)::int from public.expenses where farm_id in ('00000000-0000-0000-0000-0000000007f1', '00000000-0000-0000-0000-0000000007f2')),
  2, 'Master vê todas (inclusive excluídas)'
);

select * from finish();
rollback;
