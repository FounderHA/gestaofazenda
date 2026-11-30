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

-- Animais de exemplo na Fazenda Teste (códigos válidos).
insert into public.animals (id, farm_id, code, marking_number, name, owner_id, breed_id, sex, birth_date, milk_avg_l)
select v.id::uuid, '20000000-0000-0000-0000-000000000001', v.code, v.marca, v.nome,
       (select id from public.owners where name = v.dono),
       (select id from public.breeds where name = v.raca),
       v.sexo, v.nasc::date, v.leite
from (values
  ('30000000-0000-0000-0000-000000000001', 'Y82DYWZ', '101', 'Mimosa',   'Luciano', 'Girolando', 'femea', '2019-03-10', 18.5),
  ('30000000-0000-0000-0000-000000000002', 'J2Q9Q6Y', '102', 'Estrela',  'Denice',  'Holandesa', 'femea', '2020-07-22', 22.0),
  ('30000000-0000-0000-0000-000000000003', 'A23APMW', '103', 'Pintada',  'Rafael',  'Gir',       'femea', '2018-11-05', 12.0),
  ('30000000-0000-0000-0000-000000000004', 'S5JTC8T', null,  'Trovão',   'Gabriel', 'Nelore',    'macho', '2017-01-15', null),
  ('30000000-0000-0000-0000-000000000005', '3EBC5B3', '105', null,       'Bruna',   'Jersey',    'femea', '2021-09-30', 15.5),
  ('30000000-0000-0000-0000-000000000006', 'G2EHA49', '106', 'Faceira',  'Luciano', 'Mestiça',   'femea', '2022-02-14', null)
) as v(id, code, marca, nome, dono, raca, sexo, nasc, leite);

insert into public.animals (id, farm_id, code, marking_number, name, owner_id, breed_id, sex, birth_date, mother_id, father_id)
values ('30000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000001', 'NGVMH0N', '107', 'Bezerrinha',
        (select id from public.owners where name = 'Luciano'), (select id from public.breeds where name = 'Girolando'),
        'femea', '2026-09-01', '30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000004');

-- Sêmen e eventos de reprodução de exemplo (datas relativas a hoje).
insert into public.semen (id, farm_id, code, bull_name, bull_registry, breed_id, supplier, purchase_date, doses_purchased) values
  ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'GIR-2210', 'Radar da Cachoeira', 'RG 12345',
   (select id from public.breeds where name = 'Gir'), 'Central Genética', current_date - 120, 10),
  ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'HOL-0815', 'Supremo', null,
   (select id from public.breeds where name = 'Holandesa'), 'Central Genética', current_date - 60, 5);

-- Estrela: inseminada há 270 dias e prenha → parto previsto em ~13 dias.
insert into public.animal_events (farm_id, animal_id, kind, occurred_on, semen_id, inseminator) values
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 'inseminacao', current_date - 270,
   '40000000-0000-0000-0000-000000000002', 'João');
insert into public.animal_events (farm_id, animal_id, kind, occurred_on, pregnant) values
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 'diagnostico', current_date - 230, true);
-- Pintada: inseminada há 20 dias.
insert into public.animal_events (farm_id, animal_id, kind, occurred_on, semen_id, inseminator) values
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 'inseminacao', current_date - 20,
   '40000000-0000-0000-0000-000000000001', 'João');
-- Observação no Trovão.
insert into public.animal_events (farm_id, animal_id, kind, occurred_on, notes) values
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000004', 'observacao', current_date - 3,
   'Casco da pata traseira esquerda precisa de atenção.');

-- Atividades de exemplo na Fazenda Teste.
insert into public.tasks (id, farm_id, title, description, priority, due_date, assignee_id, animal_id) values
  ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Consertar a cerca do pasto 3',
   'Mourões quebrados perto da porteira.', 'alta', current_date + 2, '10000000-0000-0000-0000-000000000003', null),
  ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Casqueamento do Trovão',
   null, 'media', current_date + 7, '10000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000004'),
  ('50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 'Limpar o bebedouro',
   null, 'baixa', current_date - 1, '10000000-0000-0000-0000-000000000003', null),
  ('50000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000001', 'Comprar sal mineral',
   'Acabando no galpão.', 'urgente', current_date, '10000000-0000-0000-0000-000000000002', null);
insert into public.task_updates (farm_id, task_id, kind, notes) values
  ('20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'execucao', 'Troquei 2 mourões, faltam 3.');
insert into public.task_updates (farm_id, task_id, kind) values
  ('20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000003', 'conclusao');

-- Estoque de exemplo na Fazenda Teste (lançado como o Master, que pode tudo).
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', false);
insert into public.suppliers (id, name, city, phone) values
  ('60000000-0000-0000-0000-000000000001', 'Agropecuária Boa Vista', 'Patos de Minas', '(34) 3822-0000'),
  ('60000000-0000-0000-0000-000000000002', 'Casa do Fazendeiro', 'Uberlândia', null);
insert into public.stock_items (id, farm_id, name, type_id, unit_id, ideal_qty, min_qty) values
  ('70000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Ração 22%',
   (select id from public.stock_types where name = 'Alimentação'), (select id from public.units where name = 'Kg'), 1000, 300),
  ('70000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Ivermectina 1%',
   (select id from public.stock_types where name = 'Medicação'), (select id from public.units where name = 'Litro'), 2, 0.5),
  ('70000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 'Arame liso',
   (select id from public.stock_types where name = 'Utilitários'), (select id from public.units where name = 'Metro'), 500, 100);
insert into public.stock_movements (farm_id, item_id, kind, quantity, unit_cost) values
  ('20000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', 'inicial', 500, 2.40),
  ('20000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000002', 'inicial', 1.5, 89.90),
  ('20000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000003', 'inicial', 80, 1.10);
insert into public.stock_movements (farm_id, item_id, kind, quantity, notes) values
  ('20000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', 'saida', -250, 'Trato da semana');
select set_config('request.jwt.claims', '', false);

-- Leite de exemplo na Fazenda Teste (últimos dias).
insert into public.milk_entries (farm_id, kind, liters, occurred_on) values
  ('20000000-0000-0000-0000-000000000001', 'producao', 64, current_date - 3),
  ('20000000-0000-0000-0000-000000000001', 'producao', 70.5, current_date - 2),
  ('20000000-0000-0000-0000-000000000001', 'producao', 66, current_date - 1);
insert into public.milk_entries (farm_id, kind, liters, occurred_on, notes) values
  ('20000000-0000-0000-0000-000000000001', 'venda', -134.5, current_date - 1, 'Laticínio');

-- Despesas de exemplo na Fazenda Teste (mês atual e os dois anteriores).
insert into public.expenses (farm_id, paid_on, competence, description, category_id, amount)
select '20000000-0000-0000-0000-000000000001', d.pago, date_trunc('month', d.pago)::date, d.descricao,
       (select id from public.expense_categories where name = d.categoria), d.valor
from (values
  (current_date - 2, 'Salário do vaqueiro', 'Mão de obra', 2400.00),
  (current_date - 5, 'Conta de luz', 'Energia', 812.37),
  (current_date - 8, 'Diesel do trator', 'Combustível', 650.00),
  ((current_date - interval '1 month')::date, 'Salário do vaqueiro', 'Mão de obra', 2400.00),
  ((current_date - interval '1 month')::date, 'Conta de luz', 'Energia', 765.90),
  ((current_date - interval '1 month')::date, 'Vacina aftosa', 'Veterinário', 380.00),
  ((current_date - interval '2 months')::date, 'Salário do vaqueiro', 'Mão de obra', 2400.00),
  ((current_date - interval '2 months')::date, 'Conserto da ordenhadeira', 'Manutenção', 1150.00)
) as d (pago, descricao, categoria, valor);

-- Materiais das atividades (Etapa 13B)
insert into public.task_materials (farm_id, task_id, stock_item_id, description, unit_id, quantity) values
  ('20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000003', null, null, 120),
  ('20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', null, 'Grampos para cerca', (select id from public.units where name = 'Kg'), 2),
  ('20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000004', '70000000-0000-0000-0000-000000000001', null, null, 200);
