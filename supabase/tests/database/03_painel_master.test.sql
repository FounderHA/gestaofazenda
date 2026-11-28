-- =============================================================================
-- Testes da base do painel do Master (e-mail no perfil, novos eventos).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'nova.conta@teste.local', '{"full_name":"Nova Conta"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'outra.conta@teste.local', '{}');

select is(
  (select email from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'),
  'nova.conta@teste.local',
  'O perfil recebe o e-mail da conta'
);
select is(
  (select full_name from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'),
  'Nova Conta',
  'O perfil recebe o nome informado na criação'
);

update auth.users set email = 'trocado@teste.local' where id = '00000000-0000-0000-0000-0000000000b1';
select is(
  (select email from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'),
  'trocado@teste.local',
  'Trocar o e-mail no Auth atualiza o perfil'
);

-- O e-mail não pode ser alterado pelo app (só pelo Auth).
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
select throws_ok(
  $$update public.profiles set email = 'falso@teste.local' where id = '00000000-0000-0000-0000-0000000000b2'$$,
  '42501', null,
  'O usuário não altera o e-mail do perfil pelo app'
);
set local role postgres;

select lives_ok(
  $$insert into public.app_events (event_type, details) values ('conta_criada', '{}'), ('senha_redefinida', '{}')$$,
  'Eventos de conta criada e senha redefinida são aceitos'
);
select throws_ok(
  $$insert into public.app_events (event_type) values ('qualquer_coisa')$$,
  '23514', null,
  'Tipos de evento desconhecidos continuam bloqueados'
);

select * from finish();
rollback;
