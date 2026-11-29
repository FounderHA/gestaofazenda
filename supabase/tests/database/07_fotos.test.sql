-- =============================================================================
-- Testes das fotos dos animais (Storage "fotos-animais" e tabela animal_photos).
-- Rodar: npm run db:testar
-- =============================================================================
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(13);

create schema testes_fotos;
grant usage on schema testes_fotos to authenticated;
create function testes_fotos.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;
grant execute on function testes_fotos.como(uuid) to authenticated;
create function testes_fotos.principal(p_animal uuid) returns uuid language sql security definer set search_path = '' as $$
  select id from public.animal_photos where animal_id = p_animal and is_main and deleted_at is null;
$$;
grant execute on function testes_fotos.principal(uuid) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000002a1', 'admin.fa@teste.local'),
  ('00000000-0000-0000-0000-0000000002a2', 'operador.fa@teste.local'),
  ('00000000-0000-0000-0000-0000000002a3', 'admin.fb@teste.local');
insert into public.farms (id, name) values
  ('00000000-0000-0000-0000-0000000002f1', 'Fotos A'),
  ('00000000-0000-0000-0000-0000000002f2', 'Fotos B');
insert into public.farm_members (farm_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000002f1', '00000000-0000-0000-0000-0000000002a1', 'admin'),
  ('00000000-0000-0000-0000-0000000002f1', '00000000-0000-0000-0000-0000000002a2', 'operator'),
  ('00000000-0000-0000-0000-0000000002f2', '00000000-0000-0000-0000-0000000002a3', 'admin');
insert into public.animals (id, farm_id, code, sex) values
  ('00000000-0000-0000-0000-0000000002b1', '00000000-0000-0000-0000-0000000002f1', 'FK26PSK', 'femea');

set local role authenticated;

-- ------------------------------------------------------------------ Storage
select testes_fotos.como('00000000-0000-0000-0000-0000000002a1');
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('fotos-animais', '00000000-0000-0000-0000-0000000002f1/00000000-0000-0000-0000-0000000002b1/f1.webp')$$,
  'Admin envia arquivo na pasta da sua fazenda'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('fotos-animais', '00000000-0000-0000-0000-0000000002f2/qualquer/f.webp')$$,
  '42501', null, 'Admin não envia arquivo na pasta de outra fazenda'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('fotos-animais', 'pasta-sem-sentido/f.webp')$$,
  '42501', null, 'Caminho fora do padrão é recusado'
);
select testes_fotos.como('00000000-0000-0000-0000-0000000002a2');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('fotos-animais', '00000000-0000-0000-0000-0000000002f1/00000000-0000-0000-0000-0000000002b1/f2.webp')$$,
  '42501', null, 'Operador não envia fotos'
);
select is(
  (select count(*) from storage.objects where bucket_id = 'fotos-animais'
     and name like '00000000-0000-0000-0000-0000000002f1/%'),
  1::bigint, 'Operador vê as fotos da sua fazenda'
);
select testes_fotos.como('00000000-0000-0000-0000-0000000002a3');
select is(
  (select count(*) from storage.objects where bucket_id = 'fotos-animais'
     and name like '00000000-0000-0000-0000-0000000002f1/%'),
  0::bigint, 'Admin de outra fazenda não vê as fotos'
);

-- ------------------------------------------------------------ animal_photos
select testes_fotos.como('00000000-0000-0000-0000-0000000002a1');
select lives_ok(
  $$insert into public.animal_photos (id, farm_id, animal_id, path, thumb_path) values
    ('00000000-0000-0000-0000-0000000002c1', '00000000-0000-0000-0000-0000000002f1', '00000000-0000-0000-0000-0000000002b1',
     '00000000-0000-0000-0000-0000000002f1/00000000-0000-0000-0000-0000000002b1/f1.webp',
     '00000000-0000-0000-0000-0000000002f1/00000000-0000-0000-0000-0000000002b1/f1-mini.webp')$$,
  'Registra a primeira foto'
);
select is(testes_fotos.principal('00000000-0000-0000-0000-0000000002b1'), '00000000-0000-0000-0000-0000000002c1'::uuid,
  'A primeira foto vira a principal');
insert into public.animal_photos (id, farm_id, animal_id, path, thumb_path) values
  ('00000000-0000-0000-0000-0000000002c2', '00000000-0000-0000-0000-0000000002f1', '00000000-0000-0000-0000-0000000002b1',
   '00000000-0000-0000-0000-0000000002f1/00000000-0000-0000-0000-0000000002b1/f2.webp',
   '00000000-0000-0000-0000-0000000002f1/00000000-0000-0000-0000-0000000002b1/f2-mini.webp');
update public.animal_photos set is_main = true where id = '00000000-0000-0000-0000-0000000002c2';
select is(testes_fotos.principal('00000000-0000-0000-0000-0000000002b1'), '00000000-0000-0000-0000-0000000002c2'::uuid,
  'Escolher outra principal desmarca a anterior');
update public.animal_photos set deleted_at = now() where id = '00000000-0000-0000-0000-0000000002c2';
select is(testes_fotos.principal('00000000-0000-0000-0000-0000000002b1'), '00000000-0000-0000-0000-0000000002c1'::uuid,
  'Remover a principal promove outra foto');
select throws_ok(
  $$insert into public.animal_photos (farm_id, animal_id, path, thumb_path) values
    ('00000000-0000-0000-0000-0000000002f1', '00000000-0000-0000-0000-0000000002b1', 'outra/pasta/f.webp', 'outra/pasta/f-mini.webp')$$,
  '23514', null, 'O caminho do arquivo precisa ser fazenda/animal'
);
select throws_ok(
  $$update public.animal_photos set path = 'x' where id = '00000000-0000-0000-0000-0000000002c1'$$,
  '42501', null, 'O arquivo de uma foto não pode ser trocado'
);
select testes_fotos.como('00000000-0000-0000-0000-0000000002a2');
select throws_ok(
  $$insert into public.animal_photos (farm_id, animal_id, path, thumb_path) values
    ('00000000-0000-0000-0000-0000000002f1', '00000000-0000-0000-0000-0000000002b1',
     '00000000-0000-0000-0000-0000000002f1/00000000-0000-0000-0000-0000000002b1/f9.webp',
     '00000000-0000-0000-0000-0000000002f1/00000000-0000-0000-0000-0000000002b1/f9-mini.webp')$$,
  '42501', null, 'Operador não registra fotos'
);

select * from finish();
rollback;
