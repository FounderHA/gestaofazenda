-- =============================================================================
-- Testes da Reprodução — Etapa 1: inseminadores e modelos de protocolo.
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

create schema testes_rep;
grant usage on schema testes_rep to authenticated;
create function testes_rep.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_rep.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000009a0', 'master.rep@teste.local'),
  ('00000000-0000-0000-0000-0000000009a1', 'admin.rep@teste.local'),
  ('00000000-0000-0000-0000-0000000009a2', 'operador.rep@teste.local'),
  ('00000000-0000-0000-0000-0000000009a3', 'admin.outra.rep@teste.local');
update public.profiles set is_master = true where id = '00000000-0000-0000-0000-0000000009a0';
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000009f1', 'Reprodução A'),
  ('00000000-0000-0000-0000-0000000009f2', 'Reprodução B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000009f1', '00000000-0000-0000-0000-0000000009a1', 'admin'),
  ('00000000-0000-0000-0000-0000000009f1', '00000000-0000-0000-0000-0000000009a2', 'operator'),
  ('00000000-0000-0000-0000-0000000009f2', '00000000-0000-0000-0000-0000000009a3', 'admin');
insert into public.stock_items (id, farm_id, name, type_id, unit_id) values
  ('00000000-0000-0000-0000-0000000009b1', '00000000-0000-0000-0000-0000000009f1', 'Implante',
   (select id from public.stock_types order by sort_order limit 1), (select id from public.units order by sort_order limit 1)),
  ('00000000-0000-0000-0000-0000000009b2', '00000000-0000-0000-0000-0000000009f2', 'Implante B',
   (select id from public.stock_types order by sort_order limit 1), (select id from public.units order by sort_order limit 1));

set local role authenticated;

-- ------------------------------------------------------------ Inseminadores
select testes_rep.como('00000000-0000-0000-0000-0000000009a1');
select throws_ok(
  $$insert into public.inseminators (farm_id, name) values ('00000000-0000-0000-0000-0000000009f1', 'João')$$,
  '42501', null,
  'Admin não cadastra inseminador (só o Master)'
);
select testes_rep.como('00000000-0000-0000-0000-0000000009a0');
select lives_ok(
  $$insert into public.inseminators (id, farm_id, name)
    values ('00000000-0000-0000-0000-0000000009e1', '00000000-0000-0000-0000-0000000009f1', 'João')$$,
  'Master cadastra inseminador'
);
select throws_ok(
  $$insert into public.inseminators (farm_id, name) values ('00000000-0000-0000-0000-0000000009f1', ' joão ')$$,
  '23505', null,
  'Nome repetido na mesma fazenda é recusado'
);
select testes_rep.como('00000000-0000-0000-0000-0000000009a2');
select is(
  (select count(*) from public.inseminators where farm_id = '00000000-0000-0000-0000-0000000009f1'),
  1::bigint,
  'Operador vê os inseminadores da fazenda'
);
select testes_rep.como('00000000-0000-0000-0000-0000000009a3');
select is(
  (select count(*) from public.inseminators where farm_id = '00000000-0000-0000-0000-0000000009f1'),
  0::bigint,
  'Admin de outra fazenda não vê os inseminadores da A'
);

-- ------------------------------------------------------- Modelos de protocolo
select testes_rep.como('00000000-0000-0000-0000-0000000009a1');
select lives_ok(
  $$select public.save_repro_protocol('00000000-0000-0000-0000-0000000009c1', '00000000-0000-0000-0000-0000000009f1',
    '{"name": "IATF D0-D9-D11", "bull_exposure": true, "bull_days_after_ai": 7, "diagnosis_days_after_ai": 30,
      "steps": [
        {"day": 0, "name": "Colocar implante", "is_ai": false,
         "products": [{"stock_item_id": "00000000-0000-0000-0000-0000000009b1", "dose": 1}]},
        {"day": 9, "name": "Retirar implante", "is_ai": false},
        {"day": 11, "name": "IATF", "is_ai": true}]}'::jsonb)$$,
  'Admin cria modelo com passos e produtos'
);
select is(
  (select count(*) from public.repro_protocol_steps where protocol_id = '00000000-0000-0000-0000-0000000009c1'),
  3::bigint,
  'Modelo ficou com 3 passos'
);
select lives_ok(
  $$select public.save_repro_protocol('00000000-0000-0000-0000-0000000009c1', '00000000-0000-0000-0000-0000000009f1',
    '{"name": "IATF D0-D8-D10", "bull_exposure": false, "diagnosis_days_after_ai": 30,
      "steps": [{"day": 0, "name": "Colocar implante"}, {"day": 10, "name": "IATF", "is_ai": true}]}'::jsonb)$$,
  'Admin edita o modelo (passos recriados)'
);
select is(
  (select count(*) from public.repro_protocol_steps where protocol_id = '00000000-0000-0000-0000-0000000009c1'),
  2::bigint,
  'Depois de editar, ficaram 2 passos'
);
select throws_ok(
  $$select public.save_repro_protocol(gen_random_uuid(), '00000000-0000-0000-0000-0000000009f1',
    '{"name": "Sem IATF", "bull_exposure": false, "diagnosis_days_after_ai": 30,
      "steps": [{"day": 0, "name": "Colocar implante"}]}'::jsonb)$$,
  '23514', 'Marque exatamente um passo como a IATF.',
  'Modelo sem passo de IATF é recusado'
);
select throws_ok(
  $$select public.save_repro_protocol(gen_random_uuid(), '00000000-0000-0000-0000-0000000009f1',
    '{"name": "IATF no meio", "bull_exposure": false, "diagnosis_days_after_ai": 30,
      "steps": [{"day": 9, "name": "IATF", "is_ai": true}, {"day": 11, "name": "Depois"}]}'::jsonb)$$,
  '23514', 'A IATF precisa ser o último passo do protocolo.',
  'IATF que não é o último passo é recusada'
);
select throws_ok(
  $$select public.save_repro_protocol(gen_random_uuid(), '00000000-0000-0000-0000-0000000009f1',
    '{"name": "Repasse sem dias", "bull_exposure": true, "diagnosis_days_after_ai": 30,
      "steps": [{"day": 11, "name": "IATF", "is_ai": true}]}'::jsonb)$$,
  '23514', null,
  'Repasse ligado precisa dos dias'
);
select throws_ok(
  $$select public.save_repro_protocol(gen_random_uuid(), '00000000-0000-0000-0000-0000000009f1',
    '{"name": "Produto de fora", "bull_exposure": false, "diagnosis_days_after_ai": 30,
      "steps": [{"day": 11, "name": "IATF", "is_ai": true,
                 "products": [{"stock_item_id": "00000000-0000-0000-0000-0000000009b2", "dose": 1}]}]}'::jsonb)$$,
  '23514', 'O produto precisa ser um item do estoque desta fazenda.',
  'Produto do estoque de outra fazenda é recusado'
);

select testes_rep.como('00000000-0000-0000-0000-0000000009a2');
select throws_ok(
  $$select public.save_repro_protocol(gen_random_uuid(), '00000000-0000-0000-0000-0000000009f1',
    '{"name": "Do operador", "bull_exposure": false, "diagnosis_days_after_ai": 30,
      "steps": [{"day": 11, "name": "IATF", "is_ai": true}]}'::jsonb)$$,
  '42501', null,
  'Operador não cria modelo'
);
select is(
  (select count(*) from public.repro_protocols where farm_id = '00000000-0000-0000-0000-0000000009f1'),
  1::bigint,
  'Operador vê os modelos da fazenda'
);

select testes_rep.como('00000000-0000-0000-0000-0000000009a3');
select throws_ok(
  $$select public.save_repro_protocol('00000000-0000-0000-0000-0000000009c1', '00000000-0000-0000-0000-0000000009f1',
    '{"name": "Invasor", "bull_exposure": false, "diagnosis_days_after_ai": 30,
      "steps": [{"day": 11, "name": "IATF", "is_ai": true}]}'::jsonb)$$,
  '42501', null,
  'Admin de outra fazenda não altera o modelo da A'
);

select * from finish();
rollback;
