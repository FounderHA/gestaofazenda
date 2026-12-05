-- =============================================================================
-- Testes: uso do sistema (só o Master consulta).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);

create schema testes_uso;
grant usage on schema testes_uso to authenticated;
create function testes_uso.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_uso.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000005a1', 'master.uso@teste.local'),
  ('00000000-0000-0000-0000-0000000005a2', 'admin.uso@teste.local');
update public.profiles set is_master = true where id = '00000000-0000-0000-0000-0000000005a1';

set local role authenticated;

select testes_uso.como('00000000-0000-0000-0000-0000000005a2');
select throws_ok(
  $$select public.system_usage()$$,
  '42501', 'Só o Master vê o uso do sistema.',
  'Quem não é Master não vê o uso'
);

select testes_uso.como('00000000-0000-0000-0000-0000000005a1');
select ok((public.system_usage() ->> 'banco_bytes')::bigint > 0, 'Master vê o tamanho do banco');
select ok((public.system_usage() ->> 'contas')::int >= 2, 'Conta as contas');
select ok(jsonb_array_length(public.system_usage() -> 'tabelas') between 1 and 8, 'Lista as maiores tabelas');

set local role anon;
select throws_ok($$select public.system_usage()$$, '42501', null, 'Visitante sem login não chama');

select * from finish();
rollback;
