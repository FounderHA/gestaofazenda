-- =============================================================================
-- Testes das atividades: fluxo de status e permissões (especificação §7).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(24);

create schema testes_atv;
grant usage on schema testes_atv to authenticated;
create function testes_atv.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_atv.como(uuid) to authenticated;
create function testes_atv.status(p_id uuid) returns text language sql security definer set search_path = '' as $$
  select status from public.tasks where id = p_id;
$$;
grant execute on function testes_atv.status(uuid) to authenticated;
create function testes_atv.titulo(p_id uuid) returns text language sql security definer set search_path = '' as $$
  select title from public.tasks where id = p_id;
$$;
grant execute on function testes_atv.titulo(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000003a1', 'admin.atv@teste.local'),
  ('00000000-0000-0000-0000-0000000003a2', 'operador.atv@teste.local'),
  ('00000000-0000-0000-0000-0000000003a3', 'admin.outra@teste.local'),
  ('00000000-0000-0000-0000-0000000003a4', 'sem.fazenda.atv@teste.local');
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000003f1', 'Atividades A'),
  ('00000000-0000-0000-0000-0000000003f2', 'Atividades B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003a1', 'admin'),
  ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003a2', 'operator'),
  ('00000000-0000-0000-0000-0000000003f2', '00000000-0000-0000-0000-0000000003a3', 'admin');

set local role authenticated;

-- ------------------------------------------------------------ Operador cria
select testes_atv.como('00000000-0000-0000-0000-0000000003a2');
select lives_ok(
  $$insert into public.tasks (id, farm_id, title, priority, assignee_id)
    values ('00000000-0000-0000-0000-0000000003b1', '00000000-0000-0000-0000-0000000003f1', 'Consertar cerca', 'alta',
            '00000000-0000-0000-0000-0000000003a2')$$,
  'Operador cria atividade'
);
select is(testes_atv.status('00000000-0000-0000-0000-0000000003b1'), 'pendente', 'Atividade nasce pendente');
select throws_ok(
  $$insert into public.tasks (farm_id, title, assignee_id)
    values ('00000000-0000-0000-0000-0000000003f1', 'X', '00000000-0000-0000-0000-0000000003a3')$$,
  '23514', null, 'Responsável precisa ter acesso à fazenda'
);
update public.tasks set title = 'Mudado' where id = '00000000-0000-0000-0000-0000000003b1';
select is(testes_atv.titulo('00000000-0000-0000-0000-0000000003b1'), 'Consertar cerca', 'Operador não edita atividade (nem a própria)');
select throws_ok(
  $$insert into public.task_updates (farm_id, task_id, kind)
    values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b1', 'execucao')$$,
  '23514', null, 'Execução precisa de descrição'
);
select lives_ok(
  $$insert into public.task_updates (farm_id, task_id, kind, notes)
    values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b1', 'execucao', 'Troquei 3 mourões')$$,
  'Operador registra execução'
);
select is(testes_atv.status('00000000-0000-0000-0000-0000000003b1'), 'em_andamento', 'Execução deixa "em andamento"');
select lives_ok(
  $$insert into public.task_updates (farm_id, task_id, kind)
    values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b1', 'pausa')$$,
  'Operador pausa (volta para pendente)'
);
select is(testes_atv.status('00000000-0000-0000-0000-0000000003b1'), 'pendente', 'Pausa volta para "pendente"');
select lives_ok(
  $$insert into public.task_updates (farm_id, task_id, kind)
    values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b1', 'conclusao')$$,
  'Operador sinaliza conclusão'
);
select is(testes_atv.status('00000000-0000-0000-0000-0000000003b1'), 'aguardando', 'Fica "aguardando confirmação"');
select throws_ok(
  $$insert into public.task_updates (farm_id, task_id, kind)
    values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b1', 'confirmacao')$$,
  '42501', null, 'Operador não confirma'
);
select is(
  (select count(*) from public.tasks where id = '00000000-0000-0000-0000-0000000003b1'),
  1::bigint, 'Operador vê a atividade aberta'
);

-- ------------------------------------------------------------- Admin decide
select testes_atv.como('00000000-0000-0000-0000-0000000003a1');
select throws_ok(
  $$insert into public.task_updates (farm_id, task_id, kind)
    values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b1', 'recusa')$$,
  '23514', null, 'Recusa exige motivo'
);
select lives_ok(
  $$insert into public.task_updates (farm_id, task_id, kind, notes)
    values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b1', 'recusa', 'Faltou o canto norte')$$,
  'Admin recusa com motivo'
);
select is(testes_atv.status('00000000-0000-0000-0000-0000000003b1'), 'pendente', 'Recusa volta para "pendente"');
insert into public.task_updates (farm_id, task_id, kind)
  values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b1', 'conclusao');
select lives_ok(
  $$insert into public.task_updates (farm_id, task_id, kind)
    values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b1', 'confirmacao')$$,
  'Admin confirma'
);
select is(testes_atv.status('00000000-0000-0000-0000-0000000003b1'), 'concluida', 'Atividade concluída');
select throws_ok(
  $$insert into public.task_updates (farm_id, task_id, kind, notes)
    values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b1', 'cancelamento', 'tarde demais')$$,
  '23514', null, 'Concluída não pode ser cancelada'
);
select lives_ok(
  $$insert into public.tasks (id, farm_id, title) values ('00000000-0000-0000-0000-0000000003b2', '00000000-0000-0000-0000-0000000003f1', 'Vacinar bezerros')$$,
  'Admin cria outra atividade'
);
select lives_ok(
  $$insert into public.task_updates (farm_id, task_id, kind, notes)
    values ('00000000-0000-0000-0000-0000000003f1', '00000000-0000-0000-0000-0000000003b2', 'cancelamento', 'Vacina em falta')$$,
  'Admin cancela com motivo'
);

-- --------------------------------------------- Operador não vê concluídas/canceladas
select testes_atv.como('00000000-0000-0000-0000-0000000003a2');
select is(
  (select count(*) from public.tasks where farm_id = '00000000-0000-0000-0000-0000000003f1'),
  0::bigint, 'Operador não vê concluídas nem canceladas'
);

-- ----------------------------------------------------------- Outras fazendas
select testes_atv.como('00000000-0000-0000-0000-0000000003a3');
select is(
  (select count(*) from public.tasks where farm_id = '00000000-0000-0000-0000-0000000003f1'),
  0::bigint, 'Admin de outra fazenda não vê as atividades'
);
select testes_atv.como('00000000-0000-0000-0000-0000000003a4');
select throws_ok(
  $$insert into public.tasks (farm_id, title) values ('00000000-0000-0000-0000-0000000003f1', 'Intruso')$$,
  '42501', null, 'Quem não tem acesso à fazenda não cria atividade'
);

select * from finish();
rollback;
