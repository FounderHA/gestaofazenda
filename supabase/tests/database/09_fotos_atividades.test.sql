-- =============================================================================
-- Testes das fotos das atividades (Storage "fotos-atividades" e task_photos).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

create schema testes_fta;
grant usage on schema testes_fta to authenticated;
create function testes_fta.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_fta.como(uuid) to authenticated;
create function testes_fta.removida(p_id uuid) returns boolean language sql security definer set search_path = '' as $$
  select deleted_at is not null from public.task_photos where id = p_id;
$$;
grant execute on function testes_fta.removida(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000004a1', 'admin.fta@teste.local'),
  ('00000000-0000-0000-0000-0000000004a2', 'operador.fta@teste.local'),
  ('00000000-0000-0000-0000-0000000004a3', 'admin.outra.fta@teste.local');
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000004f1', 'Fotos Atividades A'),
  ('00000000-0000-0000-0000-0000000004f2', 'Fotos Atividades B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000004f1', '00000000-0000-0000-0000-0000000004a1', 'admin'),
  ('00000000-0000-0000-0000-0000000004f1', '00000000-0000-0000-0000-0000000004a2', 'operator'),
  ('00000000-0000-0000-0000-0000000004f2', '00000000-0000-0000-0000-0000000004a3', 'admin');
insert into public.tasks (id, farm_id, title) values
  ('00000000-0000-0000-0000-0000000004b1', '00000000-0000-0000-0000-0000000004f1', 'Pintar o galpão'),
  ('00000000-0000-0000-0000-0000000004b2', '00000000-0000-0000-0000-0000000004f2', 'Outra fazenda');

set local role authenticated;

-- Operador registra uma execução (c1) e o Admin outra (c2); o Operador também pausa (c3).
select testes_fta.como('00000000-0000-0000-0000-0000000004a2');
insert into public.task_updates (id, farm_id, task_id, kind, notes) values
  ('00000000-0000-0000-0000-0000000004c1', '00000000-0000-0000-0000-0000000004f1',
   '00000000-0000-0000-0000-0000000004b1', 'execucao', 'Primeira demão');
insert into public.task_updates (id, farm_id, task_id, kind) values
  ('00000000-0000-0000-0000-0000000004c3', '00000000-0000-0000-0000-0000000004f1',
   '00000000-0000-0000-0000-0000000004b1', 'pausa');

-- ------------------------------------------------------------------ Storage
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('fotos-atividades', '00000000-0000-0000-0000-0000000004f1/00000000-0000-0000-0000-0000000004b1/p1.jpg')$$,
  'Operador envia foto na pasta de uma atividade aberta'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('fotos-atividades', '00000000-0000-0000-0000-0000000004f2/00000000-0000-0000-0000-0000000004b2/p.jpg')$$,
  '42501', null, 'Não envia foto na pasta de outra fazenda'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('fotos-atividades', '00000000-0000-0000-0000-0000000004f1/00000000-0000-0000-0000-0000000004b2/p.jpg')$$,
  '42501', null, 'Não envia foto com fazenda e atividade trocadas'
);

-- ------------------------------------------------------------------ Registro
select lives_ok(
  $$insert into public.task_photos (id, farm_id, task_id, update_id, path, thumb_path) values
    ('00000000-0000-0000-0000-0000000004d1', '00000000-0000-0000-0000-0000000004f1',
     '00000000-0000-0000-0000-0000000004b1', '00000000-0000-0000-0000-0000000004c1',
     '00000000-0000-0000-0000-0000000004f1/00000000-0000-0000-0000-0000000004b1/p1.jpg',
     '00000000-0000-0000-0000-0000000004f1/00000000-0000-0000-0000-0000000004b1/p1-mini.jpg')$$,
  'Operador anexa foto à própria execução'
);
select throws_ok(
  $$insert into public.task_photos (farm_id, task_id, update_id, path, thumb_path) values
    ('00000000-0000-0000-0000-0000000004f1', '00000000-0000-0000-0000-0000000004b1',
     '00000000-0000-0000-0000-0000000004c3',
     '00000000-0000-0000-0000-0000000004f1/00000000-0000-0000-0000-0000000004b1/p3.jpg',
     '00000000-0000-0000-0000-0000000004f1/00000000-0000-0000-0000-0000000004b1/p3-mini.jpg')$$,
  '23514', null, 'Foto só em registro de execução'
);
select throws_ok(
  $$insert into public.task_photos (farm_id, task_id, update_id, path, thumb_path) values
    ('00000000-0000-0000-0000-0000000004f1', '00000000-0000-0000-0000-0000000004b1',
     '00000000-0000-0000-0000-0000000004c1', 'outro/lugar/p4.jpg', 'outro/lugar/p4-mini.jpg')$$,
  '23514', null, 'Caminho fora da pasta da atividade é recusado'
);
select is((select count(*)::int from public.task_photos), 1, 'Operador vê a foto da atividade aberta');

select testes_fta.como('00000000-0000-0000-0000-0000000004a1');
select throws_ok(
  $$insert into public.task_photos (farm_id, task_id, update_id, path, thumb_path) values
    ('00000000-0000-0000-0000-0000000004f1', '00000000-0000-0000-0000-0000000004b1',
     '00000000-0000-0000-0000-0000000004c1',
     '00000000-0000-0000-0000-0000000004f1/00000000-0000-0000-0000-0000000004b1/p5.jpg',
     '00000000-0000-0000-0000-0000000004f1/00000000-0000-0000-0000-0000000004b1/p5-mini.jpg')$$,
  '42501', null, 'Ninguém anexa foto à execução de outra pessoa'
);
select throws_ok(
  $$update public.task_photos set path = 'x' where id = '00000000-0000-0000-0000-0000000004d1'$$,
  '42501', null, 'O arquivo da foto não pode ser trocado'
);

-- Operador tenta remover: sem efeito. Admin conclui a atividade.
select testes_fta.como('00000000-0000-0000-0000-0000000004a2');
update public.task_photos set deleted_at = now() where id = '00000000-0000-0000-0000-0000000004d1';
select is(testes_fta.removida('00000000-0000-0000-0000-0000000004d1'), false, 'Operador não remove foto');
insert into public.task_updates (farm_id, task_id, kind) values
  ('00000000-0000-0000-0000-0000000004f1', '00000000-0000-0000-0000-0000000004b1', 'conclusao');
select testes_fta.como('00000000-0000-0000-0000-0000000004a1');
insert into public.task_updates (farm_id, task_id, kind) values
  ('00000000-0000-0000-0000-0000000004f1', '00000000-0000-0000-0000-0000000004b1', 'confirmacao');

-- ------------------------------------------------------- Atividade fechada
select testes_fta.como('00000000-0000-0000-0000-0000000004a2');
select is((select count(*)::int from public.task_photos), 0, 'Operador não vê fotos de atividade concluída');
select is(
  (select count(*)::int from storage.objects where bucket_id = 'fotos-atividades'), 0,
  'Operador não vê arquivos de atividade concluída'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('fotos-atividades', '00000000-0000-0000-0000-0000000004f1/00000000-0000-0000-0000-0000000004b1/p6.jpg')$$,
  '42501', null, 'Não envia foto em atividade concluída'
);

select testes_fta.como('00000000-0000-0000-0000-0000000004a1');
select is(
  (select count(*)::int from storage.objects where bucket_id = 'fotos-atividades'), 1,
  'Admin vê os arquivos da atividade concluída'
);
update public.task_photos set deleted_at = now() where id = '00000000-0000-0000-0000-0000000004d1';
select is(testes_fta.removida('00000000-0000-0000-0000-0000000004d1'), true, 'Admin remove foto (remoção lógica)');

select testes_fta.como('00000000-0000-0000-0000-0000000004a3');
select is((select count(*)::int from public.task_photos), 0, 'Admin de outra fazenda não vê as fotos');

select * from finish();
rollback;
