-- =============================================================================
-- Testes da Reprodução — Etapa 5: diagnóstico do lote e ligação dos eventos
-- lançados depois na ficha do animal.
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(18);

create schema testes_diag;
grant usage on schema testes_diag to authenticated;
create function testes_diag.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_diag.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000ca1', 'admin.diag@teste.local'),
  ('00000000-0000-0000-0000-000000000ca2', 'operador.diag@teste.local');
insert into public.farms (id, name) values ('00000000-0000-0000-0000-000000000cf1', 'Diag A');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000cf1', '00000000-0000-0000-0000-000000000ca1', 'admin'),
  ('00000000-0000-0000-0000-000000000cf1', '00000000-0000-0000-0000-000000000ca2', 'operator');
insert into public.animals (id, farm_id, code, sex, status, repro_status) values
  ('00000000-0000-0000-0000-000000000cb1', '00000000-0000-0000-0000-000000000cf1', 'FK26PSK', 'femea', 'na_fazenda', 'vazia'),
  ('00000000-0000-0000-0000-000000000cb2', '00000000-0000-0000-0000-000000000cf1', 'ZQ1DD7W', 'femea', 'na_fazenda', 'vazia'),
  ('00000000-0000-0000-0000-000000000cb3', '00000000-0000-0000-0000-000000000cf1', 'DXPQ1AY', 'femea', 'na_fazenda', 'vazia');
insert into public.animals (id, farm_id, code, sex, status) values
  ('00000000-0000-0000-0000-000000000cb4', '00000000-0000-0000-0000-000000000cf1', 'V7GTZMA', 'macho', 'na_fazenda');
insert into public.semen (id, farm_id, code, bull_name, doses_purchased) values
  ('00000000-0000-0000-0000-000000000cc1', '00000000-0000-0000-0000-000000000cf1', 'HOL-1', 'Supremo', 10);
insert into public.repro_protocols (id, farm_id, name, bull_exposure, bull_days_after_ai, diagnosis_days_after_ai)
values ('00000000-0000-0000-0000-000000000ce1', '00000000-0000-0000-0000-000000000cf1', 'IATF', true, 7, 30);
insert into public.repro_protocol_steps (id, farm_id, protocol_id, day, name, is_ai) values
  ('00000000-0000-0000-0000-000000000ce2', '00000000-0000-0000-0000-000000000cf1', '00000000-0000-0000-0000-000000000ce1', 0, 'Implante', false),
  ('00000000-0000-0000-0000-000000000ce3', '00000000-0000-0000-0000-000000000cf1', '00000000-0000-0000-0000-000000000ce1', 11, 'IATF', true);

create function testes_diag.vaca(p_animal uuid) returns uuid language sql as $$
  select id from public.repro_batch_animals where batch_id = '00000000-0000-0000-0000-000000000c01' and animal_id = p_animal;
$$;
grant execute on function testes_diag.vaca(uuid) to authenticated;
create function testes_diag.passo(p_tipo text) returns uuid language sql as $$
  select id from public.repro_batch_steps where batch_id = '00000000-0000-0000-0000-000000000c01' and kind = p_tipo;
$$;
grant execute on function testes_diag.passo(text) to authenticated;
-- Resultado das três vacas: { bb1, bb2, bb3 }.
create function testes_diag.resultados(r1 text, r2 text, r3 text) returns jsonb language sql as $$
  select json_build_object('animals', json_build_array(
    json_build_object('id', testes_diag.vaca('00000000-0000-0000-0000-000000000cb1'), 'result', r1),
    json_build_object('id', testes_diag.vaca('00000000-0000-0000-0000-000000000cb2'), 'result', r2),
    json_build_object('id', testes_diag.vaca('00000000-0000-0000-0000-000000000cb3'), 'result', r3)))::jsonb;
$$;
grant execute on function testes_diag.resultados(text, text, text) to authenticated;

set local role authenticated;
select testes_diag.como('00000000-0000-0000-0000-000000000ca1');
select public.create_repro_batch('00000000-0000-0000-0000-000000000c01', '00000000-0000-0000-0000-000000000cf1',
  '{"name": "Lote D", "protocol_id": "00000000-0000-0000-0000-000000000ce1", "start_date": "2026-11-01",
    "animals": [{"animal_id": "00000000-0000-0000-0000-000000000cb1", "semen_id": "00000000-0000-0000-0000-000000000cc1"},
                {"animal_id": "00000000-0000-0000-0000-000000000cb2", "semen_id": "00000000-0000-0000-0000-000000000cc1"},
                {"animal_id": "00000000-0000-0000-0000-000000000cb3", "semen_id": "00000000-0000-0000-0000-000000000cc1"}]}'::jsonb);

select testes_diag.como('00000000-0000-0000-0000-000000000ca2');
select throws_ok(
  $$select public.register_repro_batch_diagnosis(testes_diag.passo('diagnostico'), '2026-12-02',
    testes_diag.resultados('iatf', 'iatf', 'vazia'))$$,
  '23514', 'Lance a IATF antes do diagnóstico.',
  'Diagnóstico só depois da IATF'
);

select public.register_repro_batch_ai(testes_diag.passo('iatf'), '2026-11-12', json_build_object(
  'animals', json_build_array(
    json_build_object('id', testes_diag.vaca('00000000-0000-0000-0000-000000000cb1'), 'inseminated', true),
    json_build_object('id', testes_diag.vaca('00000000-0000-0000-0000-000000000cb2'), 'inseminated', true),
    json_build_object('id', testes_diag.vaca('00000000-0000-0000-0000-000000000cb3'), 'inseminated', true)))::jsonb);
select public.start_repro_batch_bull(testes_diag.passo('repasse'), '2026-11-19',
  json_build_object('bull_id', '00000000-0000-0000-0000-000000000cb4',
                    'animals', json_build_array(testes_diag.vaca('00000000-0000-0000-0000-000000000cb1')))::jsonb);

-- ---------------------------------------------------------------- Recusas
select throws_ok(
  $$select public.register_repro_batch_diagnosis(testes_diag.passo('diagnostico'), '2026-11-12',
    testes_diag.resultados('iatf', 'iatf', 'vazia'))$$,
  '23514', 'O diagnóstico precisa ser depois da IATF (12/11/2026).',
  'Data precisa ser depois da IATF'
);
select throws_ok(
  $$select public.register_repro_batch_diagnosis(testes_diag.passo('diagnostico'), current_date + 5,
    testes_diag.resultados('iatf', 'iatf', 'vazia'))$$,
  '23514', 'A data do diagnóstico não pode ser no futuro.',
  'Diagnóstico não pode ter data futura'
);
select throws_ok(
  $$select public.register_repro_batch_diagnosis(testes_diag.passo('diagnostico'), '2026-12-02',
    testes_diag.resultados('iatf', 'touro', 'vazia'))$$,
  '23514', 'Vaca ZQ1DD7W: não ficou com o touro.',
  'Prenha do touro só para quem ficou com o touro'
);
select throws_ok(
  $$select public.register_repro_batch_diagnosis(testes_diag.passo('diagnostico'), '2026-12-02',
    testes_diag.resultados('iatf', 'iatf', null))$$,
  '23514', 'Vaca DXPQ1AY: escolha o resultado.',
  'Vaca sem resultado é recusada (com o código dela)'
);
select throws_ok(
  $$select public.register_repro_batch_diagnosis(testes_diag.passo('diagnostico'), '2026-12-02',
    json_build_object('animals', json_build_array(
      json_build_object('id', testes_diag.vaca('00000000-0000-0000-0000-000000000cb1'), 'result', 'iatf')))::jsonb)$$,
  '23514', 'Marque o resultado de todas as vacas do lote.',
  'Precisa marcar todas as vacas'
);
select throws_ok(
  $$select public.register_repro_batch_diagnosis(testes_diag.passo('repasse'), '2026-12-02',
    testes_diag.resultados('iatf', 'iatf', 'vazia'))$$,
  '23514', 'Este passo não é o diagnóstico.',
  'Só no passo do diagnóstico'
);

-- ------------------------------------------------------------- Lançamento
select lives_ok(
  $$select public.register_repro_batch_diagnosis(testes_diag.passo('diagnostico'), '2026-12-02',
    testes_diag.resultados('touro', 'iatf', 'vazia'))$$,
  'Operador lança o diagnóstico'
);

set local role postgres;
select is(
  (select count(*) from public.animal_events
   where repro_batch_id = '00000000-0000-0000-0000-000000000c01' and kind = 'diagnostico'),
  3::bigint,
  'Um diagnóstico por vaca, ligado ao lote'
);
select is(
  (select string_agg(a.code || ':' || a.repro_status, ', ' order by a.code) from public.animals a
   where a.id in ('00000000-0000-0000-0000-000000000cb1', '00000000-0000-0000-0000-000000000cb2',
                  '00000000-0000-0000-0000-000000000cb3')),
  'DXPQ1AY:vazia, FK26PSK:prenha, ZQ1DD7W:prenha',
  'Vacas ficam prenhas ou vazias'
);
select is(
  (select string_agg(x.diagnosis, ', ' order by a.code) from public.repro_batch_animals x
   join public.animals a on a.id = x.animal_id
   where x.batch_id = '00000000-0000-0000-0000-000000000c01'),
  'vazia, touro, iatf',
  'Resultado gravado em cada vaca do lote'
);
select is(
  (select notes from public.animal_events where id =
    (select diagnosis_event_id from public.repro_batch_animals where id = testes_diag.vaca('00000000-0000-0000-0000-000000000cb1'))),
  'Diagnóstico do lote Lote D — prenha do touro V7GTZM-A (repasse)',
  'Histórico diz que a prenhez é do touro'
);
select is(
  (select status from public.repro_batches where id = '00000000-0000-0000-0000-000000000c01'),
  'encerrado',
  'Lote encerrado'
);
select is(
  (select count(*) from public.repro_batch_steps where id = testes_diag.passo('diagnostico') and done_on = '2026-12-02'),
  1::bigint,
  'Passo do diagnóstico feito'
);

-- ---------------------------------------- Depois do lote, na ficha do animal
set local role authenticated;
select testes_diag.como('00000000-0000-0000-0000-000000000ca1');
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, pregnant)
    values ('00000000-0000-0000-0000-000000000cf1', '00000000-0000-0000-0000-000000000cb2', 'diagnostico', '2026-12-02', false)$$,
  'Diagnóstico na ficha de vaca prenha (perdeu a prenhez)'
);
set local role postgres;
select is(
  (select repro_batch_id from public.animal_events
   where animal_id = '00000000-0000-0000-0000-000000000cb2' and kind = 'diagnostico' and occurred_on = '2026-12-02' and notes is null),
  '00000000-0000-0000-0000-000000000c01'::uuid,
  'Diagnóstico da ficha fica ligado ao lote da última inseminação'
);
select is(
  (select repro_status from public.animals where id = '00000000-0000-0000-0000-000000000cb2'),
  'vazia',
  'Vaca volta para vazia'
);
insert into public.animal_events (farm_id, animal_id, kind, occurred_on, semen_id)
values ('00000000-0000-0000-0000-000000000cf1', '00000000-0000-0000-0000-000000000cb2', 'inseminacao', '2026-12-03',
        '00000000-0000-0000-0000-000000000cc1');
insert into public.animal_events (farm_id, animal_id, kind, occurred_on, pregnant)
values ('00000000-0000-0000-0000-000000000cf1', '00000000-0000-0000-0000-000000000cb2', 'diagnostico', '2026-12-03', true);
select is(
  (select repro_batch_id from public.animal_events
   where animal_id = '00000000-0000-0000-0000-000000000cb2' and kind = 'diagnostico' and occurred_on = '2026-12-03'),
  null,
  'Depois de inseminação avulsa, o diagnóstico não fica ligado ao lote'
);

select * from finish();
rollback;
