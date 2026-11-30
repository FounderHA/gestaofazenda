-- =============================================================================
-- Testes do Histórico: quem lê o log unificado (especificação §11).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);

create schema testes_his;
grant usage on schema testes_his to authenticated;
create function testes_his.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_his.como(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000008a0', 'master.his@teste.local'),
  ('00000000-0000-0000-0000-0000000008a1', 'admin.his@teste.local'),
  ('00000000-0000-0000-0000-0000000008a2', 'operador.his@teste.local'),
  ('00000000-0000-0000-0000-0000000008a3', 'admin.outra.his@teste.local'),
  ('00000000-0000-0000-0000-0000000008a4', 'operador.outra.his@teste.local');
update public.profiles set is_master = true where id = '00000000-0000-0000-0000-0000000008a0';
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000008f1', 'Histórico A'),
  ('00000000-0000-0000-0000-0000000008f2', 'Histórico B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000008f1', '00000000-0000-0000-0000-0000000008a1', 'admin'),
  ('00000000-0000-0000-0000-0000000008f1', '00000000-0000-0000-0000-0000000008a2', 'operator'),
  ('00000000-0000-0000-0000-0000000008f2', '00000000-0000-0000-0000-0000000008a3', 'admin'),
  ('00000000-0000-0000-0000-0000000008f2', '00000000-0000-0000-0000-0000000008a4', 'operator');

set local role authenticated;

-- Operador da fazenda A lança leite e entra/sai do app.
select testes_his.como('00000000-0000-0000-0000-0000000008a2');
insert into public.milk_entries (farm_id, kind, liters) values ('00000000-0000-0000-0000-0000000008f1', 'producao', 100);
select public.log_app_event('login');
-- Operador da fazenda B também.
select testes_his.como('00000000-0000-0000-0000-0000000008a4');
insert into public.milk_entries (farm_id, kind, liters) values ('00000000-0000-0000-0000-0000000008f2', 'producao', 50);
select public.log_app_event('login');

-- Escopo: só os registros criados neste teste.
reset role;
create function testes_his.qtd(p_source text) returns int language sql as $$
  select count(*)::int from public.history
  where source = p_source
    and ((source = 'dado' and table_name = 'milk_entries'
          and farm_id in ('00000000-0000-0000-0000-0000000008f1', '00000000-0000-0000-0000-0000000008f2'))
      or (source = 'evento' and user_id in ('00000000-0000-0000-0000-0000000008a2', '00000000-0000-0000-0000-0000000008a4')));
$$;
grant execute on function testes_his.qtd(text) to authenticated;
set local role authenticated;

select is(testes_his.qtd('dado'), 0, 'Operador não lê o histórico de dados');
select is(testes_his.qtd('evento'), 0, 'Operador não lê os eventos');

select testes_his.como('00000000-0000-0000-0000-0000000008a1');
select is(testes_his.qtd('dado'), 1, 'Admin vê os dados só da sua fazenda');
select is(testes_his.qtd('evento'), 1, 'Admin vê o login das pessoas da sua fazenda');
select is(
  (select user_id from public.history where source = 'evento'
     and user_id in ('00000000-0000-0000-0000-0000000008a2', '00000000-0000-0000-0000-0000000008a4')),
  '00000000-0000-0000-0000-0000000008a2'::uuid, 'E não o de outra fazenda'
);
select throws_ok(
  $$delete from public.history$$,
  null, null, 'O histórico não se apaga pela visão'
);

select testes_his.como('00000000-0000-0000-0000-0000000008a0');
select is(testes_his.qtd('dado'), 2, 'Master vê os dados de todas as fazendas');
select is(testes_his.qtd('evento'), 2, 'Master vê todos os eventos');

-- Acesso removido: o Admin deixa de ver os logins da pessoa.
select testes_his.como('00000000-0000-0000-0000-0000000008a0');
reset role;
update public.farm_members set deleted_at = now()
  where user_id = '00000000-0000-0000-0000-0000000008a2';
set local role authenticated;
select testes_his.como('00000000-0000-0000-0000-0000000008a1');
select is(testes_his.qtd('evento'), 0, 'Sem acesso ativo, o login some para o Admin');

select * from finish();
rollback;
