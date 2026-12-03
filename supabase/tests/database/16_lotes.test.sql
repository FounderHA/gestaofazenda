-- =============================================================================
-- Testes da Reprodução — Etapa 2: lotes de IATF.
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(18);

create schema testes_lote;
grant usage on schema testes_lote to authenticated;
create function testes_lote.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_lote.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000aa1', 'admin.lote@teste.local'),
  ('00000000-0000-0000-0000-000000000aa2', 'operador.lote@teste.local'),
  ('00000000-0000-0000-0000-000000000aa3', 'admin.outra.lote@teste.local');
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-000000000af1', 'Lotes A'),
  ('00000000-0000-0000-0000-000000000af2', 'Lotes B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000af1', '00000000-0000-0000-0000-000000000aa1', 'admin'),
  ('00000000-0000-0000-0000-000000000af1', '00000000-0000-0000-0000-000000000aa2', 'operator'),
  ('00000000-0000-0000-0000-000000000af2', '00000000-0000-0000-0000-000000000aa3', 'admin');
insert into public.animals (id, farm_id, code, sex, status, repro_status) values
  ('00000000-0000-0000-0000-000000000ab1', '00000000-0000-0000-0000-000000000af1', 'FK26PSK', 'femea', 'na_fazenda', 'vazia'),
  ('00000000-0000-0000-0000-000000000ab2', '00000000-0000-0000-0000-000000000af1', 'ZQ1DD7W', 'femea', 'na_fazenda', 'vazia'),
  ('00000000-0000-0000-0000-000000000ab3', '00000000-0000-0000-0000-000000000af1', 'DXPQ1AY', 'femea', 'na_fazenda', 'prenha');
insert into public.animals (id, farm_id, code, sex, status) values
  ('00000000-0000-0000-0000-000000000ab4', '00000000-0000-0000-0000-000000000af1', 'V7GTZMA', 'macho', 'na_fazenda');
insert into public.stock_items (id, farm_id, name, type_id, unit_id) values
  ('00000000-0000-0000-0000-000000000ac1', '00000000-0000-0000-0000-000000000af1', 'Benzoato',
   (select id from public.stock_types order by sort_order limit 1), (select id from public.units order by sort_order limit 1));
insert into public.repro_protocols (id, farm_id, name, bull_exposure, bull_days_after_ai, diagnosis_days_after_ai)
values ('00000000-0000-0000-0000-000000000ad1', '00000000-0000-0000-0000-000000000af1', 'IATF', true, 7, 30);
insert into public.repro_protocol_steps (id, farm_id, protocol_id, day, name, is_ai) values
  ('00000000-0000-0000-0000-000000000ae1', '00000000-0000-0000-0000-000000000af1', '00000000-0000-0000-0000-000000000ad1', 0, 'Implante', false),
  ('00000000-0000-0000-0000-000000000ae2', '00000000-0000-0000-0000-000000000af1', '00000000-0000-0000-0000-000000000ad1', 11, 'IATF', true);
insert into public.repro_step_products (farm_id, step_id, stock_item_id, dose_per_animal) values
  ('00000000-0000-0000-0000-000000000af1', '00000000-0000-0000-0000-000000000ae1', '00000000-0000-0000-0000-000000000ac1', 2);

set local role authenticated;

-- ------------------------------------------------------------- Criar o lote
select testes_lote.como('00000000-0000-0000-0000-000000000aa2');
select throws_ok(
  $$select public.create_repro_batch(gen_random_uuid(), '00000000-0000-0000-0000-000000000af1',
    '{"name": "Lote X", "protocol_id": "00000000-0000-0000-0000-000000000ad1", "start_date": "2026-12-01",
      "animals": [{"animal_id": "00000000-0000-0000-0000-000000000ab1"}]}'::jsonb)$$,
  '42501', null,
  'Operador não cria lote'
);

select testes_lote.como('00000000-0000-0000-0000-000000000aa1');
select throws_ok(
  $$select public.create_repro_batch(gen_random_uuid(), '00000000-0000-0000-0000-000000000af1',
    '{"name": "Com prenha", "protocol_id": "00000000-0000-0000-0000-000000000ad1", "start_date": "2026-12-01",
      "animals": [{"animal_id": "00000000-0000-0000-0000-000000000ab3"}]}'::jsonb)$$,
  '23514', 'Vaca prenha não entra no lote.',
  'Vaca prenha é recusada'
);
select throws_ok(
  $$select public.create_repro_batch(gen_random_uuid(), '00000000-0000-0000-0000-000000000af1',
    '{"name": "Com macho", "protocol_id": "00000000-0000-0000-0000-000000000ad1", "start_date": "2026-12-01",
      "animals": [{"animal_id": "00000000-0000-0000-0000-000000000ab4"}]}'::jsonb)$$,
  '23514', 'Só fêmeas na fazenda entram no lote.',
  'Macho é recusado'
);
select lives_ok(
  $$select public.create_repro_batch('00000000-0000-0000-0000-000000000a01', '00000000-0000-0000-0000-000000000af1',
    '{"name": "Lote dezembro", "protocol_id": "00000000-0000-0000-0000-000000000ad1", "start_date": "2026-12-01",
      "animals": [{"animal_id": "00000000-0000-0000-0000-000000000ab1"},
                  {"animal_id": "00000000-0000-0000-0000-000000000ab2"}]}'::jsonb)$$,
  'Admin cria o lote com duas vacas'
);
select is(
  (select string_agg(kind || ':' || due_on, ', ' order by day) from public.repro_batch_steps
   where batch_id = '00000000-0000-0000-0000-000000000a01'),
  'passo:2026-12-01, iatf:2026-12-12, repasse:2026-12-19, diagnostico:2027-01-11',
  'Agenda montada a partir do D0 (repasse D18, diagnóstico D41)'
);
select is(
  (select count(*) from public.repro_batch_step_products p
   join public.repro_batch_steps s on s.id = p.step_id
   where s.batch_id = '00000000-0000-0000-0000-000000000a01'),
  1::bigint,
  'Produtos copiados do modelo'
);
select throws_ok(
  $$select public.create_repro_batch(gen_random_uuid(), '00000000-0000-0000-0000-000000000af1',
    '{"name": "Outro", "protocol_id": "00000000-0000-0000-0000-000000000ad1", "start_date": "2026-12-02",
      "animals": [{"animal_id": "00000000-0000-0000-0000-000000000ab1"}]}'::jsonb)$$,
  '23514', 'Esta vaca já está em outro lote em andamento.',
  'Vaca não entra em dois lotes ao mesmo tempo'
);

-- Mudar o modelo não altera o lote.
select lives_ok(
  $$select public.save_repro_protocol('00000000-0000-0000-0000-000000000ad1', '00000000-0000-0000-0000-000000000af1',
    '{"name": "IATF", "bull_exposure": false, "diagnosis_days_after_ai": 30,
      "steps": [{"day": 10, "name": "IATF", "is_ai": true}]}'::jsonb)$$,
  'Admin muda o modelo'
);
select is(
  (select count(*) from public.repro_batch_steps where batch_id = '00000000-0000-0000-0000-000000000a01'),
  4::bigint,
  'O lote continua com a agenda antiga'
);

-- ---------------------------------------------------------- Passo feito
select testes_lote.como('00000000-0000-0000-0000-000000000aa2');
select lives_ok(
  $$select public.complete_repro_batch_step(
    (select id from public.repro_batch_steps where batch_id = '00000000-0000-0000-0000-000000000a01' and day = 0),
    '2026-12-01')$$,
  'Operador marca o D0 como feito'
);
select is(
  (select quantity from public.stock_items where id = '00000000-0000-0000-0000-000000000ac1'),
  -4.000::numeric,
  'Saída no estoque: 2 por vaca × 2 vacas'
);
select is(
  (select done_by from public.repro_batch_steps where batch_id = '00000000-0000-0000-0000-000000000a01' and day = 0),
  '00000000-0000-0000-0000-000000000aa2'::uuid,
  'Grava quem fez'
);
select throws_ok(
  $$select public.complete_repro_batch_step(
    (select id from public.repro_batch_steps where batch_id = '00000000-0000-0000-0000-000000000a01' and day = 0),
    '2026-12-01')$$,
  '23514', 'Este passo já foi marcado como feito.',
  'Não marca o mesmo passo duas vezes'
);
select throws_ok(
  $$select public.complete_repro_batch_step(
    (select id from public.repro_batch_steps where batch_id = '00000000-0000-0000-0000-000000000a01' and kind = 'iatf'),
    '2026-12-12')$$,
  '23514', 'Este passo tem lançamento próprio.',
  'IATF não é marcada por aqui'
);
update public.repro_batch_animals set removed_on = '2026-12-05'
where batch_id = '00000000-0000-0000-0000-000000000a01'
  and animal_id = '00000000-0000-0000-0000-000000000ab2';
select is(
  (select removed_on from public.repro_batch_animals
   where batch_id = '00000000-0000-0000-0000-000000000a01'
     and animal_id = '00000000-0000-0000-0000-000000000ab2'),
  null::date,
  'Operador não tira vaca do lote'
);

-- --------------------------------------------------------- Vacas do lote
select testes_lote.como('00000000-0000-0000-0000-000000000aa1');
select lives_ok(
  $$update public.repro_batch_animals set removed_on = '2026-12-05', removed_reason = 'Perdeu o implante'
    where batch_id = '00000000-0000-0000-0000-000000000a01'
      and animal_id = '00000000-0000-0000-0000-000000000ab2'$$,
  'Admin tira uma vaca do lote'
);

select testes_lote.como('00000000-0000-0000-0000-000000000aa3');
select is(
  (select count(*) from public.repro_batches where farm_id = '00000000-0000-0000-0000-000000000af1'),
  0::bigint,
  'Admin de outra fazenda não vê os lotes da A'
);
select throws_ok(
  $$select public.complete_repro_batch_step(
    (select id from public.repro_batch_steps limit 1), current_date)$$,
  '23514', null,
  'Admin de outra fazenda não marca passo da A'
);

select * from finish();
rollback;
