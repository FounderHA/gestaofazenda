-- =============================================================================
-- Testes de pesagem e medicação (eventos do animal).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);

create schema testes_pm;
grant usage on schema testes_pm to authenticated;
create function testes_pm.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_pm.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000001a1', 'admin.pm@teste.local'),
  ('00000000-0000-0000-0000-0000000001a2', 'operador.pm@teste.local');
insert into public.farms (id, name) values ('00000000-0000-0000-0000-0000000001f1', 'Pesagem');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000001f1', '00000000-0000-0000-0000-0000000001a1', 'admin'),
  ('00000000-0000-0000-0000-0000000001f1', '00000000-0000-0000-0000-0000000001a2', 'operator');
insert into public.animals (id, farm_id, code, sex, status) values
  ('00000000-0000-0000-0000-0000000001b1', '00000000-0000-0000-0000-0000000001f1', 'FK26PSK', 'femea', 'na_fazenda'),
  ('00000000-0000-0000-0000-0000000001b2', '00000000-0000-0000-0000-0000000001f1', 'V7GTZMA', 'macho', 'morta');

set local role authenticated;
select testes_pm.como('00000000-0000-0000-0000-0000000001a1');

select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, weight_kg)
    values ('00000000-0000-0000-0000-0000000001f1', '00000000-0000-0000-0000-0000000001b1', 'pesagem', '2026-06-01', 432.5)$$,
  'Admin registra pesagem'
);
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on)
    values ('00000000-0000-0000-0000-0000000001f1', '00000000-0000-0000-0000-0000000001b1', 'pesagem', '2026-06-01')$$,
  '23514', null, 'Pesagem exige o peso'
);
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, weight_kg)
    values ('00000000-0000-0000-0000-0000000001f1', '00000000-0000-0000-0000-0000000001b1', 'pesagem', '2026-06-01', 5000)$$,
  '23514', null, 'Peso absurdo é recusado'
);
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, weight_kg)
    values ('00000000-0000-0000-0000-0000000001f1', '00000000-0000-0000-0000-0000000001b2', 'pesagem', '2026-06-01', 300)$$,
  '23514', null, 'Animal que não está na fazenda não recebe pesagem'
);
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, medication, dose)
    values ('00000000-0000-0000-0000-0000000001f1', '00000000-0000-0000-0000-0000000001b1', 'medicacao', '2026-06-02', 'Ivermectina 1%', '10 ml')$$,
  'Admin registra medicação'
);
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, dose)
    values ('00000000-0000-0000-0000-0000000001f1', '00000000-0000-0000-0000-0000000001b1', 'medicacao', '2026-06-02', '10 ml')$$,
  '23514', null, 'Medicação exige o nome do medicamento'
);
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, notes, medication, weight_kg)
    values ('00000000-0000-0000-0000-0000000001f1', '00000000-0000-0000-0000-0000000001b1', 'observacao', '2026-06-03', 'Tudo certo', 'não pertence', 99)$$,
  'Observação com campos de outros tipos é aceita…'
);

set local role postgres;
select is(
  (select row(medication, weight_kg)::text from public.animal_events
    where animal_id = '00000000-0000-0000-0000-0000000001b1' and kind = 'observacao'),
  '(,)',
  '…mas os campos que não pertencem à observação são descartados'
);

set local role authenticated;
select testes_pm.como('00000000-0000-0000-0000-0000000001a2');
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, weight_kg)
    values ('00000000-0000-0000-0000-0000000001f1', '00000000-0000-0000-0000-0000000001b1', 'pesagem', '2026-06-04', 440)$$,
  '42501', null, 'Operador não registra pesagem'
);

select * from finish();
rollback;
