-- =============================================================================
-- Testes da Reprodução — Etapa 4: lançar a IATF e o repasse.
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(17);

create schema testes_iatf;
grant usage on schema testes_iatf to authenticated;
create function testes_iatf.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_iatf.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000ba1', 'admin.iatf@teste.local'),
  ('00000000-0000-0000-0000-000000000ba2', 'operador.iatf@teste.local');
insert into public.farms (id, name) values ('00000000-0000-0000-0000-000000000bf1', 'IATF A');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000bf1', '00000000-0000-0000-0000-000000000ba1', 'admin'),
  ('00000000-0000-0000-0000-000000000bf1', '00000000-0000-0000-0000-000000000ba2', 'operator');
insert into public.animals (id, farm_id, code, sex, status, repro_status) values
  ('00000000-0000-0000-0000-000000000bb1', '00000000-0000-0000-0000-000000000bf1', 'FK26PSK', 'femea', 'na_fazenda', 'vazia'),
  ('00000000-0000-0000-0000-000000000bb2', '00000000-0000-0000-0000-000000000bf1', 'ZQ1DD7W', 'femea', 'na_fazenda', 'vazia'),
  ('00000000-0000-0000-0000-000000000bb3', '00000000-0000-0000-0000-000000000bf1', 'DXPQ1AY', 'femea', 'na_fazenda', 'vazia');
insert into public.animals (id, farm_id, code, sex, status) values
  ('00000000-0000-0000-0000-000000000bb4', '00000000-0000-0000-0000-000000000bf1', 'V7GTZMA', 'macho', 'na_fazenda');
insert into public.semen (id, farm_id, code, bull_name, doses_purchased) values
  ('00000000-0000-0000-0000-000000000bc1', '00000000-0000-0000-0000-000000000bf1', 'HOL-1', 'Supremo', 10),
  ('00000000-0000-0000-0000-000000000bc2', '00000000-0000-0000-0000-000000000bf1', 'GIR-1', 'Radar', 1);
insert into public.stock_items (id, farm_id, name, type_id, unit_id) values
  ('00000000-0000-0000-0000-000000000bd1', '00000000-0000-0000-0000-000000000bf1', 'GnRH',
   (select id from public.stock_types order by sort_order limit 1), (select id from public.units order by sort_order limit 1));
insert into public.repro_protocols (id, farm_id, name, bull_exposure, bull_days_after_ai, diagnosis_days_after_ai)
values ('00000000-0000-0000-0000-000000000be1', '00000000-0000-0000-0000-000000000bf1', 'IATF', true, 7, 30);
insert into public.repro_protocol_steps (id, farm_id, protocol_id, day, name, is_ai) values
  ('00000000-0000-0000-0000-000000000be2', '00000000-0000-0000-0000-000000000bf1', '00000000-0000-0000-0000-000000000be1', 0, 'Implante', false),
  ('00000000-0000-0000-0000-000000000be3', '00000000-0000-0000-0000-000000000bf1', '00000000-0000-0000-0000-000000000be1', 11, 'IATF', true);
insert into public.repro_step_products (farm_id, step_id, stock_item_id, dose_per_animal) values
  ('00000000-0000-0000-0000-000000000bf1', '00000000-0000-0000-0000-000000000be3', '00000000-0000-0000-0000-000000000bd1', 1);

create function testes_iatf.vaca(p_animal uuid) returns uuid language sql as $$
  select id from public.repro_batch_animals where batch_id = '00000000-0000-0000-0000-000000000b01' and animal_id = p_animal;
$$;
grant execute on function testes_iatf.vaca(uuid) to authenticated;
create function testes_iatf.passo(p_tipo text) returns uuid language sql as $$
  select id from public.repro_batch_steps where batch_id = '00000000-0000-0000-0000-000000000b01' and kind = p_tipo;
$$;
grant execute on function testes_iatf.passo(text) to authenticated;

set local role authenticated;
select testes_iatf.como('00000000-0000-0000-0000-000000000ba1');
select public.create_repro_batch('00000000-0000-0000-0000-000000000b01', '00000000-0000-0000-0000-000000000bf1',
  '{"name": "Lote", "protocol_id": "00000000-0000-0000-0000-000000000be1", "start_date": "2026-11-20",
    "animals": [{"animal_id": "00000000-0000-0000-0000-000000000bb1", "semen_id": "00000000-0000-0000-0000-000000000bc1"},
                {"animal_id": "00000000-0000-0000-0000-000000000bb2", "semen_id": "00000000-0000-0000-0000-000000000bc2"},
                {"animal_id": "00000000-0000-0000-0000-000000000bb3"}]}'::jsonb);

-- ------------------------------------------------------------------- IATF
select testes_iatf.como('00000000-0000-0000-0000-000000000ba2');
select throws_ok(
  $$select public.start_repro_batch_bull(testes_iatf.passo('repasse'), '2026-12-03',
    json_build_object('bull_id', '00000000-0000-0000-0000-000000000bb4',
                      'animals', json_build_array(testes_iatf.vaca('00000000-0000-0000-0000-000000000bb1')))::jsonb)$$,
  '23514', 'Lance a IATF antes do repasse.',
  'Repasse só depois da IATF'
);
select throws_ok(
  $$select public.register_repro_batch_ai(testes_iatf.passo('iatf'), '2026-12-02', json_build_object(
    'animals', json_build_array(
      json_build_object('id', testes_iatf.vaca('00000000-0000-0000-0000-000000000bb1'), 'inseminated', true),
      json_build_object('id', testes_iatf.vaca('00000000-0000-0000-0000-000000000bb2'), 'inseminated', true),
      json_build_object('id', testes_iatf.vaca('00000000-0000-0000-0000-000000000bb3'), 'inseminated', true)))::jsonb)$$,
  '23514', 'Vaca DXPQ1AY: escolha o sêmen.',
  'Vaca sem sêmen é recusada (com o código dela)'
);
select throws_ok(
  $$select public.register_repro_batch_ai(testes_iatf.passo('iatf'), '2026-12-02', json_build_object(
    'animals', json_build_array(
      json_build_object('id', testes_iatf.vaca('00000000-0000-0000-0000-000000000bb1'), 'inseminated', true)))::jsonb)$$,
  '23514', 'Marque todas as vacas do lote (inseminada ou não).',
  'Precisa marcar todas as vacas'
);
select lives_ok(
  $$select public.register_repro_batch_ai(testes_iatf.passo('iatf'), '2026-12-02', json_build_object(
    'inseminator', 'João',
    'animals', json_build_array(
      json_build_object('id', testes_iatf.vaca('00000000-0000-0000-0000-000000000bb1'), 'inseminated', true),
      json_build_object('id', testes_iatf.vaca('00000000-0000-0000-0000-000000000bb2'), 'inseminated', true),
      json_build_object('id', testes_iatf.vaca('00000000-0000-0000-0000-000000000bb3'), 'inseminated', false)))::jsonb)$$,
  'Operador lança a IATF (duas inseminadas, uma não)'
);

set local role postgres;
select is(
  (select count(*) from public.animal_events
   where repro_batch_id = '00000000-0000-0000-0000-000000000b01' and kind = 'inseminacao' and inseminator = 'João'),
  2::bigint,
  'Uma inseminação por vaca, ligada ao lote, com o inseminador'
);
select is(
  (select repro_status from public.animals where id = '00000000-0000-0000-0000-000000000bb1'),
  'inseminada',
  'Vaca fica Inseminada'
);
select is(
  (select doses_left from public.semen_balance where id = '00000000-0000-0000-0000-000000000bc2'),
  0,
  'Desconta a dose do sêmen'
);
select is(
  (select removed_reason from public.repro_batch_animals where id = testes_iatf.vaca('00000000-0000-0000-0000-000000000bb3')),
  'Não inseminada na IATF',
  'Vaca não inseminada sai do lote'
);
select is(
  (select quantity from public.stock_items where id = '00000000-0000-0000-0000-000000000bd1'),
  -2.000::numeric,
  'Produto do passo da IATF: dose × vacas inseminadas'
);
select is(
  (select string_agg(kind || ':' || due_on, ', ' order by day) from public.repro_batch_steps
   where batch_id = '00000000-0000-0000-0000-000000000b01' and kind in ('repasse', 'diagnostico')),
  'repasse:2026-12-09, diagnostico:2027-01-01',
  'IATF um dia depois: repasse e diagnóstico andam junto'
);
set local role authenticated;
select testes_iatf.como('00000000-0000-0000-0000-000000000ba2');
select throws_ok(
  $$select public.register_repro_batch_ai(testes_iatf.passo('iatf'), '2026-12-02', '{"animals": []}'::jsonb)$$,
  '23514', 'A IATF deste lote já foi lançada.',
  'Não lança a IATF duas vezes'
);

-- ---------------------------------------------------------------- Repasse
select throws_ok(
  $$select public.start_repro_batch_bull(testes_iatf.passo('repasse'), '2026-12-03',
    json_build_object('bull_id', '00000000-0000-0000-0000-000000000bb2',
                      'animals', json_build_array(testes_iatf.vaca('00000000-0000-0000-0000-000000000bb1')))::jsonb)$$,
  '23514', 'Escolha um touro (macho na fazenda) do Rebanho.',
  'Fêmea não serve de touro'
);
select throws_ok(
  $$select public.start_repro_batch_bull(testes_iatf.passo('repasse'), '2026-12-03',
    json_build_object('bull_id', '00000000-0000-0000-0000-000000000bb4', 'animals', json_build_array())::jsonb)$$,
  '23514', 'Escolha as vacas que ficam com o touro.',
  'Precisa de pelo menos uma vaca'
);
select lives_ok(
  $$select public.start_repro_batch_bull(testes_iatf.passo('repasse'), '2026-12-03',
    json_build_object('bull_id', '00000000-0000-0000-0000-000000000bb4',
                      'animals', json_build_array(testes_iatf.vaca('00000000-0000-0000-0000-000000000bb1'),
                                                  testes_iatf.vaca('00000000-0000-0000-0000-000000000bb2')))::jsonb)$$,
  'Operador lança o repasse com o touro'
);
set local role postgres;
select is(
  (select bull_id from public.repro_batches where id = '00000000-0000-0000-0000-000000000b01'),
  '00000000-0000-0000-0000-000000000bb4'::uuid,
  'Touro gravado no lote'
);
select is(
  (select count(*) from public.repro_batch_animals where batch_id = '00000000-0000-0000-0000-000000000b01' and with_bull),
  2::bigint,
  'Duas vacas com o touro'
);
select isnt(
  (select done_on from public.repro_batch_steps where id = testes_iatf.passo('repasse')),
  null,
  'Repasse marcado como feito'
);

select * from finish();
rollback;
