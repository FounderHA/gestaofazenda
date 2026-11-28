-- =============================================================================
-- Dados de TESTE do banco LOCAL (aplicados por `npm run db:resetar`).
-- Nunca vão para produção. Senha de todos: teste1234
--
--   master@local.test     Master
--   admin@local.test      Admin da Fazenda Teste e da Fazenda Dois
--   operador@local.test   Operador da Fazenda Teste
--   semfazenda@local.test sem vínculo com fazenda
-- =============================================================================

with novos (id, email, nome) as (
  values
    ('10000000-0000-0000-0000-000000000001'::uuid, 'master@local.test', 'Master (teste)'),
    ('10000000-0000-0000-0000-000000000002'::uuid, 'admin@local.test', 'Admin (teste)'),
    ('10000000-0000-0000-0000-000000000003'::uuid, 'operador@local.test', 'Operador (teste)'),
    ('10000000-0000-0000-0000-000000000004'::uuid, 'semfazenda@local.test', 'Sem fazenda (teste)')
), usuarios as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  )
  select
    '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
    extensions.crypt('teste1234', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', nome), now(), now(),
    '', '', '', ''
  from novos
  returning id, email
)
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now()
from usuarios;

update public.profiles set is_master = true where id = '10000000-0000-0000-0000-000000000001';

insert into public.farms (id, name, milking_weekdays) values
  ('20000000-0000-0000-0000-000000000001', 'Fazenda Teste', '{1,2,3,4,5,6}'),
  ('20000000-0000-0000-0000-000000000002', 'Fazenda Dois', '{0,1,2,3,4,5,6}');

insert into public.farm_members (farm_id, user_id, role) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'admin'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'admin'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', 'operator');
