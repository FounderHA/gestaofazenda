-- =============================================================================
-- Testes dos eventos do animal (situação, reprodução, parto) e do sêmen.
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(30);

create schema testes_eventos;
grant usage on schema testes_eventos to authenticated;
create function testes_eventos.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_eventos.como(uuid) to authenticated;
-- Atalho para ler o estado do animal (o teste roda como "authenticated").
create function testes_eventos.estado(p_id uuid) returns text language sql security definer set search_path = '' as $$
  select status || '/' || coalesce(repro_status, '-') from public.animals where id = p_id;
$$;
grant execute on function testes_eventos.estado(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'master.ev@teste.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'admin.ev@teste.local'),
  ('00000000-0000-0000-0000-0000000000f3', 'operador.ev@teste.local');
update public.profiles set is_master = true where id = '00000000-0000-0000-0000-0000000000f1';
insert into public.farms (id, name) values ('00000000-0000-0000-0000-00000000f001', 'Eventos');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000f2', 'admin'),
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000f3', 'operator');
insert into public.animals (id, farm_id, code, name, sex) values
  ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000f001', 'FK26PSK', 'Vaca 1', 'femea'),
  ('00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-00000000f001', 'V7GTZMA', 'Vaca 2', 'femea'),
  ('00000000-0000-0000-0000-00000000a003', '00000000-0000-0000-0000-00000000f001', 'T2K0HT9', 'Touro', 'macho');

set local role authenticated;

-- ----------------------------------------------------------------- Sêmen
select testes_eventos.como('00000000-0000-0000-0000-0000000000f2');
select throws_ok(
  $$insert into public.semen (farm_id, code, bull_name, doses_purchased) values ('00000000-0000-0000-0000-00000000f001', 'X1', 'Touro X', 5)$$,
  '42501', null, 'Admin não cadastra sêmen (só o Master)'
);
select testes_eventos.como('00000000-0000-0000-0000-0000000000f1');
select lives_ok(
  $$insert into public.semen (id, farm_id, code, bull_name, doses_purchased)
    values ('00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-00000000f001', 'GIR-01', 'Touro Gir', 2)$$,
  'Master cadastra sêmen com 2 doses'
);

-- ------------------------------------------------------------ Reprodução
select testes_eventos.como('00000000-0000-0000-0000-0000000000f2');
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, semen_id, inseminator)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a001', 'inseminacao', '2026-01-10',
            '00000000-0000-0000-0000-00000000b001', 'João')$$,
  'Admin registra inseminação'
);
select is(testes_eventos.estado('00000000-0000-0000-0000-00000000a001'), 'na_fazenda/inseminada', 'Fêmea fica "inseminada"');
select is(
  (select expected_calving from public.animal_events where animal_id = '00000000-0000-0000-0000-00000000a001' and kind = 'inseminacao'),
  '2026-10-20'::date,
  'Previsão de parto = inseminação + 283 dias'
);
select is((select doses_left from public.semen_balance where id = '00000000-0000-0000-0000-00000000b001'), 1, 'Saldo do sêmen desconta 1 dose');
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, semen_id, expected_calving)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a002', 'inseminacao', '2026-01-10',
            '00000000-0000-0000-0000-00000000b001', '2030-01-01')$$,
  '42501', null, 'A previsão de parto não pode ser informada pelo app'
);
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, pregnant)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a001', 'diagnostico', '2026-02-10', false)$$,
  'Diagnóstico negativo'
);
select is(testes_eventos.estado('00000000-0000-0000-0000-00000000a001'), 'na_fazenda/vazia', 'Negativo volta para "vazia"');
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, pregnant)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a001', 'diagnostico', '2026-02-11', true)$$,
  '23514', null, 'Diagnóstico só para fêmea inseminada'
);
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, semen_id)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a001', 'inseminacao', '2026-02-15',
            '00000000-0000-0000-0000-00000000b001')$$,
  'Nova inseminação usa a última dose'
);
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, semen_id)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a002', 'inseminacao', '2026-02-15',
            '00000000-0000-0000-0000-00000000b001')$$,
  '23514', null, 'Sêmen sem doses não pode ser usado'
);
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, semen_id)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a003', 'inseminacao', '2026-02-15',
            '00000000-0000-0000-0000-00000000b001')$$,
  '23514', null, 'Macho não é inseminado'
);
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, pregnant)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a001', 'diagnostico', '2026-03-20', true)$$,
  'Diagnóstico positivo'
);
select is(testes_eventos.estado('00000000-0000-0000-0000-00000000a001'), 'na_fazenda/prenha', 'Positivo deixa "prenha"');

-- ------------------------------------------------------------------ Parto
select lives_ok(
  $$insert into public.animals (id, farm_id, code, sex, birth_date, mother_id, father_semen_id)
    values ('00000000-0000-0000-0000-00000000a004', '00000000-0000-0000-0000-00000000f001', '0TJV80T', 'macho', '2026-11-20',
            '00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000b001')$$,
  'Cadastro do bezerro da fêmea prenha (pai = sêmen)'
);
select is(testes_eventos.estado('00000000-0000-0000-0000-00000000a001'), 'na_fazenda/vazia', 'Depois do parto, a mãe volta para "vazia"');
select is(
  (select calf_id from public.animal_events where animal_id = '00000000-0000-0000-0000-00000000a001' and kind = 'parto'),
  '00000000-0000-0000-0000-00000000a004'::uuid,
  'O parto entra no histórico da mãe, ligado ao bezerro'
);
select throws_ok(
  $$insert into public.animals (farm_id, code, sex, father_id, father_semen_id)
    values ('00000000-0000-0000-0000-00000000f001', '0T7MX8E', 'femea', '00000000-0000-0000-0000-00000000a003', '00000000-0000-0000-0000-00000000b001')$$,
  '23514', null, 'Pai é um touro OU um sêmen, nunca os dois'
);

-- --------------------------------------------------------------- Situação
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, new_status)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a002', 'situacao', '2026-04-01', 'desaparecida')$$,
  'Marca como desaparecida'
);
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, new_status)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a002', 'situacao', '2026-04-02', 'vendida')$$,
  '23514', null, 'Desaparecida só pode voltar para "Na fazenda"'
);
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, new_status)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a002', 'situacao', '2026-04-05', 'na_fazenda')$$,
  'Desaparecida volta para a fazenda'
);
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, new_status, buyer, weight_kg, price, cause)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a002', 'situacao', '2026-05-01', 'vendida',
            'José da Silva', 450.5, 4200.00, 'não se aplica')$$,
  'Venda com comprador, peso e valor'
);
select is(testes_eventos.estado('00000000-0000-0000-0000-00000000a002'), 'vendida/vazia', 'Animal fica "vendida"');
select is(
  (select cause from public.animal_events where animal_id = '00000000-0000-0000-0000-00000000a002' and new_status = 'vendida'),
  null, 'Dados que não se aplicam à venda (causa) são descartados'
);
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, new_status)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a002', 'situacao', '2026-05-02', 'na_fazenda')$$,
  '23514', null, 'Vendida não muda mais de situação'
);
select lives_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, notes)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a003', 'observacao', '2026-05-03', 'Mancando da pata traseira')$$,
  'Observação no histórico'
);
select throws_ok(
  $$update public.animal_events set notes = 'alterado' where animal_id = '00000000-0000-0000-0000-00000000a003'$$,
  '42501', null, 'Eventos não podem ser alterados'
);

-- ---------------------------------------------------------------- Operador
select testes_eventos.como('00000000-0000-0000-0000-0000000000f3');
select throws_ok(
  $$insert into public.animal_events (farm_id, animal_id, kind, occurred_on, notes)
    values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000a003', 'observacao', '2026-05-03', 'teste')$$,
  '42501', null, 'Operador não lança eventos'
);
select ok(
  (select count(*) from public.animal_events where farm_id = '00000000-0000-0000-0000-00000000f001') >= 8,
  'Operador consulta o histórico'
);

select * from finish();
rollback;
