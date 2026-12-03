-- =============================================================================
-- Reprodução — Etapa 1 (especificação §14): cadastros base da IATF.
--   inseminators              inseminadores da fazenda (só o Master cadastra)
--   repro_protocols           modelos de protocolo (Admin/Master)
--   repro_protocol_steps      passos do modelo (D0, D9, D11…); um é a IATF
--   repro_step_products       produtos do estoque usados no passo, dose por vaca
-- Repasse com touro e diagnóstico são contados em dias depois da IATF.
-- Os lotes (Etapa 2) copiam o modelo ao serem criados: editar o modelo não
-- muda lotes já criados.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Inseminadores
-- -----------------------------------------------------------------------------
create table public.inseminators (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.inseminators is 'Inseminadores da fazenda (só o Master altera). Sem exclusão: desativa.';
create unique index inseminators_nome_por_fazenda on public.inseminators (farm_id, lower(btrim(name)));

create trigger inseminators_audit_columns
  before insert or update on public.inseminators
  for each row execute function private.set_audit_columns();

revoke all on public.inseminators from anon, authenticated;
grant select on public.inseminators to authenticated;
grant insert (id, farm_id, name) on public.inseminators to authenticated;
grant update (name, active) on public.inseminators to authenticated;
alter table public.inseminators enable row level security;

create policy inseminators_select on public.inseminators for select to authenticated
  using (private.can_access_farm(farm_id));
create policy inseminators_insert on public.inseminators for insert to authenticated
  with check ((select private.is_master()));
create policy inseminators_update on public.inseminators for update to authenticated
  using ((select private.is_master())) with check ((select private.is_master()));

select private.enable_audit('public.inseminators');

-- -----------------------------------------------------------------------------
-- Modelos de protocolo
-- -----------------------------------------------------------------------------
create table public.repro_protocols (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  notes text check (notes is null or char_length(btrim(notes)) between 1 and 500),
  bull_exposure boolean not null default false,
  bull_days_after_ai integer check (bull_days_after_ai between 1 and 60),
  diagnosis_days_after_ai integer not null default 30 check (diagnosis_days_after_ai between 20 and 120),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint repro_protocols_repasse check (
    (bull_exposure and bull_days_after_ai is not null and bull_days_after_ai < diagnosis_days_after_ai)
    or (not bull_exposure and bull_days_after_ai is null)
  )
);
comment on table public.repro_protocols is 'Modelos de protocolo de IATF. Sem exclusão: desativa.';
create unique index repro_protocols_nome_por_fazenda on public.repro_protocols (farm_id, lower(btrim(name)));

create trigger repro_protocols_audit_columns
  before insert or update on public.repro_protocols
  for each row execute function private.set_audit_columns();

create table public.repro_protocol_steps (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  protocol_id uuid not null references public.repro_protocols (id),
  day integer not null check (day between 0 and 60),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  is_ai boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.repro_protocol_steps is 'Passos do modelo de protocolo (dia a partir do D0). is_ai = passo da IATF.';
create unique index repro_protocol_steps_dia on public.repro_protocol_steps (protocol_id, day);
create unique index repro_protocol_steps_uma_iatf on public.repro_protocol_steps (protocol_id) where is_ai;

create trigger repro_protocol_steps_audit_columns
  before insert or update on public.repro_protocol_steps
  for each row execute function private.set_audit_columns();

create table public.repro_step_products (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  step_id uuid not null references public.repro_protocol_steps (id),
  stock_item_id uuid not null references public.stock_items (id),
  dose_per_animal numeric(12,3) not null check (dose_per_animal > 0),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.repro_step_products is 'Produtos do estoque usados num passo do protocolo (dose por vaca, na unidade do item).';
create unique index repro_step_products_item on public.repro_step_products (step_id, stock_item_id);

create trigger repro_step_products_audit_columns
  before insert or update on public.repro_step_products
  for each row execute function private.set_audit_columns();

-- Passo e produto: mesma fazenda do modelo; item do estoque ativo da fazenda.
create or replace function private.guard_repro_step()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.repro_protocols p where p.id = new.protocol_id and p.farm_id = new.farm_id
  ) then
    raise exception 'O passo precisa ser da mesma fazenda do modelo.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger repro_protocol_steps_guard
  before insert or update on public.repro_protocol_steps
  for each row execute function private.guard_repro_step();

create or replace function private.guard_repro_step_product()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.repro_protocol_steps s where s.id = new.step_id and s.farm_id = new.farm_id
  ) then
    raise exception 'O produto precisa ser da mesma fazenda do passo.' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.stock_items i
    where i.id = new.stock_item_id and i.farm_id = new.farm_id and i.deleted_at is null
  ) then
    raise exception 'O produto precisa ser um item do estoque desta fazenda.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger repro_step_products_guard
  before insert or update on public.repro_step_products
  for each row execute function private.guard_repro_step_product();

revoke all on function private.guard_repro_step(), private.guard_repro_step_product() from public;

revoke all on public.repro_protocols, public.repro_protocol_steps, public.repro_step_products
  from anon, authenticated;
grant select on public.repro_protocols, public.repro_protocol_steps, public.repro_step_products
  to authenticated;
grant insert (id, farm_id, name, notes, bull_exposure, bull_days_after_ai, diagnosis_days_after_ai)
  on public.repro_protocols to authenticated;
grant update (name, notes, bull_exposure, bull_days_after_ai, diagnosis_days_after_ai, active)
  on public.repro_protocols to authenticated;
grant insert (id, farm_id, protocol_id, day, name, is_ai), delete
  on public.repro_protocol_steps to authenticated;
grant insert (id, farm_id, step_id, stock_item_id, dose_per_animal), delete
  on public.repro_step_products to authenticated;

alter table public.repro_protocols enable row level security;
alter table public.repro_protocol_steps enable row level security;
alter table public.repro_step_products enable row level security;

create policy repro_protocols_select on public.repro_protocols for select to authenticated
  using (private.can_access_farm(farm_id));
create policy repro_protocols_insert on public.repro_protocols for insert to authenticated
  with check (private.can_manage_farm(farm_id));
create policy repro_protocols_update on public.repro_protocols for update to authenticated
  using (private.can_manage_farm(farm_id)) with check (private.can_manage_farm(farm_id));

create policy repro_protocol_steps_select on public.repro_protocol_steps for select to authenticated
  using (private.can_access_farm(farm_id));
create policy repro_protocol_steps_insert on public.repro_protocol_steps for insert to authenticated
  with check (private.can_manage_farm(farm_id));
create policy repro_protocol_steps_delete on public.repro_protocol_steps for delete to authenticated
  using (private.can_manage_farm(farm_id));

create policy repro_step_products_select on public.repro_step_products for select to authenticated
  using (private.can_access_farm(farm_id));
create policy repro_step_products_insert on public.repro_step_products for insert to authenticated
  with check (private.can_manage_farm(farm_id));
create policy repro_step_products_delete on public.repro_step_products for delete to authenticated
  using (private.can_manage_farm(farm_id));

select private.enable_audit('public.repro_protocols');
select private.enable_audit('public.repro_protocol_steps');
select private.enable_audit('public.repro_step_products');

-- -----------------------------------------------------------------------------
-- Salvar o modelo inteiro (dados, passos e produtos) de uma vez.
-- p_data: { name, notes, bull_exposure, bull_days_after_ai,
--           diagnosis_days_after_ai, active,
--           steps: [{ day, name, is_ai, products: [{ stock_item_id, dose }] }] }
-- Roda com as permissões de quem chama (RLS vale). Os passos são recriados.
-- -----------------------------------------------------------------------------
create or replace function public.save_repro_protocol(p_id uuid, p_farm uuid, p_data jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_steps jsonb := coalesce(p_data -> 'steps', '[]'::jsonb);
  v_step jsonb;
  v_prod jsonb;
  v_step_id uuid;
  v_dia_iatf integer;
begin
  if not private.can_manage_farm(p_farm) then
    raise exception 'Só o Administrador cadastra modelos de protocolo.' using errcode = '42501';
  end if;
  if jsonb_typeof(v_steps) <> 'array' or jsonb_array_length(v_steps) = 0 then
    raise exception 'O modelo precisa ter pelo menos um passo.' using errcode = '23514';
  end if;
  if (select count(*) from jsonb_array_elements(v_steps) s where (s ->> 'is_ai')::boolean) <> 1 then
    raise exception 'Marque exatamente um passo como a IATF.' using errcode = '23514';
  end if;
  select (s ->> 'day')::integer into v_dia_iatf
  from jsonb_array_elements(v_steps) s where (s ->> 'is_ai')::boolean;
  if exists (select 1 from jsonb_array_elements(v_steps) s where (s ->> 'day')::integer > v_dia_iatf) then
    raise exception 'A IATF precisa ser o último passo do protocolo.' using errcode = '23514';
  end if;

  if exists (select 1 from public.repro_protocols where id = p_id) then
    update public.repro_protocols
    set name = p_data ->> 'name',
        notes = nullif(btrim(coalesce(p_data ->> 'notes', '')), ''),
        bull_exposure = (p_data ->> 'bull_exposure')::boolean,
        bull_days_after_ai = (p_data ->> 'bull_days_after_ai')::integer,
        diagnosis_days_after_ai = (p_data ->> 'diagnosis_days_after_ai')::integer,
        active = coalesce((p_data ->> 'active')::boolean, true)
    where id = p_id and farm_id = p_farm;
    if not found then
      raise exception 'Modelo não encontrado nesta fazenda.' using errcode = '23514';
    end if;
    delete from public.repro_step_products
    where step_id in (select id from public.repro_protocol_steps where protocol_id = p_id);
    delete from public.repro_protocol_steps where protocol_id = p_id;
  else
    insert into public.repro_protocols
      (id, farm_id, name, notes, bull_exposure, bull_days_after_ai, diagnosis_days_after_ai)
    values (
      p_id, p_farm, p_data ->> 'name',
      nullif(btrim(coalesce(p_data ->> 'notes', '')), ''),
      (p_data ->> 'bull_exposure')::boolean,
      (p_data ->> 'bull_days_after_ai')::integer,
      (p_data ->> 'diagnosis_days_after_ai')::integer
    );
  end if;

  for v_step in select * from jsonb_array_elements(v_steps) loop
    v_step_id := gen_random_uuid();
    insert into public.repro_protocol_steps (id, farm_id, protocol_id, day, name, is_ai)
    values (v_step_id, p_farm, p_id, (v_step ->> 'day')::integer, v_step ->> 'name',
            coalesce((v_step ->> 'is_ai')::boolean, false));
    for v_prod in select * from jsonb_array_elements(coalesce(v_step -> 'products', '[]'::jsonb)) loop
      insert into public.repro_step_products (farm_id, step_id, stock_item_id, dose_per_animal)
      values (p_farm, v_step_id, (v_prod ->> 'stock_item_id')::uuid, (v_prod ->> 'dose')::numeric);
    end loop;
  end loop;
  return p_id;
end;
$$;
comment on function public.save_repro_protocol is 'Salva o modelo de protocolo com passos e produtos (recria os passos).';

revoke all on function public.save_repro_protocol(uuid, uuid, jsonb) from public, anon;
grant execute on function public.save_repro_protocol(uuid, uuid, jsonb) to authenticated;
