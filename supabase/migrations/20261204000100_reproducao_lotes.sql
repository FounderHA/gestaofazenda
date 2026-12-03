-- =============================================================================
-- Reprodução — Etapa 2 (especificação §14.3): lotes de IATF.
--   repro_batches               lote: modelo copiado, data do D0, situação
--   repro_batch_steps           agenda do lote (passos, IATF, repasse, diagnóstico)
--   repro_batch_step_products   produtos copiados do modelo (dose por vaca)
--   repro_batch_animals         vacas do lote e o sêmen de cada uma
-- O lote copia o modelo na criação: mudar o modelo depois não altera o lote.
-- Marcar um passo como feito dá saída no estoque (dose × vacas no lote).
-- =============================================================================

create table public.repro_batches (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  protocol_id uuid references public.repro_protocols (id),
  protocol_name text not null,
  start_date date not null,
  bull_exposure boolean not null,
  bull_days_after_ai integer,
  diagnosis_days_after_ai integer not null,
  status text not null default 'ativo' check (status in ('ativo', 'encerrado', 'cancelado')),
  notes text check (notes is null or char_length(btrim(notes)) between 1 and 500),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.repro_batches is 'Lotes de IATF. Copiam o modelo de protocolo na criação. Sem exclusão: cancela.';
create index repro_batches_fazenda on public.repro_batches (farm_id, status);

create trigger repro_batches_audit_columns
  before insert or update on public.repro_batches
  for each row execute function private.set_audit_columns();

create table public.repro_batch_steps (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  batch_id uuid not null references public.repro_batches (id),
  day integer not null,
  name text not null,
  kind text not null check (kind in ('passo', 'iatf', 'repasse', 'diagnostico')),
  due_on date not null,
  done_on date,
  done_by uuid,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.repro_batch_steps is 'Agenda do lote. due_on = D0 + day. done_* = quando foi feito.';
create index repro_batch_steps_lote on public.repro_batch_steps (batch_id, day);
create index repro_batch_steps_data on public.repro_batch_steps (farm_id, due_on) where done_on is null;

create trigger repro_batch_steps_audit_columns
  before insert or update on public.repro_batch_steps
  for each row execute function private.set_audit_columns();

create table public.repro_batch_step_products (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  step_id uuid not null references public.repro_batch_steps (id),
  stock_item_id uuid not null references public.stock_items (id),
  dose_per_animal numeric(12,3) not null check (dose_per_animal > 0),
  created_at timestamptz not null default now(),
  created_by uuid
);
comment on table public.repro_batch_step_products is 'Produtos do passo do lote (copiados do modelo).';
create index repro_batch_step_products_passo on public.repro_batch_step_products (step_id);

create table public.repro_batch_animals (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  batch_id uuid not null references public.repro_batches (id),
  animal_id uuid not null references public.animals (id),
  semen_id uuid references public.semen (id),
  removed_on date,
  removed_reason text check (removed_reason is null or char_length(btrim(removed_reason)) between 1 and 200),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint repro_batch_animals_saida check (removed_on is not null or removed_reason is null)
);
comment on table public.repro_batch_animals is 'Vacas do lote e o sêmen de cada uma. Saída do lote: removed_on.';
create unique index repro_batch_animals_unica on public.repro_batch_animals (batch_id, animal_id);
create index repro_batch_animals_animal on public.repro_batch_animals (animal_id) where removed_on is null;

create trigger repro_batch_animals_audit_columns
  before insert or update on public.repro_batch_animals
  for each row execute function private.set_audit_columns();

-- Vaca do lote: fêmea ativa da fazenda, não prenha e fora de outro lote ativo;
-- sêmen da fazenda. Lote e vaca não mudam depois.
create or replace function private.guard_repro_batch_animal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.animals;
  b public.repro_batches;
begin
  if tg_op = 'UPDATE' and (new.batch_id <> old.batch_id or new.animal_id <> old.animal_id
                           or new.farm_id <> old.farm_id) then
    raise exception 'A vaca não pode mudar de lote.' using errcode = '23514';
  end if;
  select * into b from public.repro_batches where id = new.batch_id;
  if not found or b.farm_id <> new.farm_id then
    raise exception 'O lote precisa ser desta fazenda.' using errcode = '23514';
  end if;
  if b.status <> 'ativo' then
    raise exception 'Este lote não está mais em andamento.' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    select * into a from public.animals where id = new.animal_id and deleted_at is null;
    if not found or a.farm_id <> new.farm_id then
      raise exception 'O animal precisa ser desta fazenda.' using errcode = '23514';
    end if;
    if a.sex <> 'femea' or a.status <> 'na_fazenda' then
      raise exception 'Só fêmeas na fazenda entram no lote.' using errcode = '23514';
    end if;
    if a.repro_status = 'prenha' then
      raise exception 'Vaca prenha não entra no lote.' using errcode = '23514';
    end if;
    if exists (
      select 1 from public.repro_batch_animals x
      join public.repro_batches y on y.id = x.batch_id
      where x.animal_id = new.animal_id and x.removed_on is null and y.status = 'ativo'
        and x.batch_id <> new.batch_id
    ) then
      raise exception 'Esta vaca já está em outro lote em andamento.' using errcode = '23514';
    end if;
  end if;
  if new.semen_id is not null and not exists (
    select 1 from public.semen s where s.id = new.semen_id and s.farm_id = new.farm_id and s.deleted_at is null
  ) then
    raise exception 'O sêmen precisa ser desta fazenda.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger repro_batch_animals_guard
  before insert or update on public.repro_batch_animals
  for each row execute function private.guard_repro_batch_animal();

revoke all on function private.guard_repro_batch_animal() from public;

-- -----------------------------------------------------------------------------
-- Privilégios e RLS. Passos e produtos só mudam pelas funções abaixo.
-- -----------------------------------------------------------------------------
revoke all on public.repro_batches, public.repro_batch_steps, public.repro_batch_step_products,
  public.repro_batch_animals from anon, authenticated;
grant select on public.repro_batches, public.repro_batch_steps, public.repro_batch_step_products,
  public.repro_batch_animals to authenticated;
grant update (name, notes, status) on public.repro_batches to authenticated;
grant insert (id, farm_id, batch_id, animal_id, semen_id) on public.repro_batch_animals to authenticated;
grant update (semen_id, removed_on, removed_reason) on public.repro_batch_animals to authenticated;

alter table public.repro_batches enable row level security;
alter table public.repro_batch_steps enable row level security;
alter table public.repro_batch_step_products enable row level security;
alter table public.repro_batch_animals enable row level security;

create policy repro_batches_select on public.repro_batches for select to authenticated
  using (private.can_access_farm(farm_id));
create policy repro_batches_update on public.repro_batches for update to authenticated
  using (private.can_manage_farm(farm_id)) with check (private.can_manage_farm(farm_id));
create policy repro_batch_steps_select on public.repro_batch_steps for select to authenticated
  using (private.can_access_farm(farm_id));
create policy repro_batch_step_products_select on public.repro_batch_step_products for select to authenticated
  using (private.can_access_farm(farm_id));
create policy repro_batch_animals_select on public.repro_batch_animals for select to authenticated
  using (private.can_access_farm(farm_id));
create policy repro_batch_animals_insert on public.repro_batch_animals for insert to authenticated
  with check (private.can_manage_farm(farm_id));
create policy repro_batch_animals_update on public.repro_batch_animals for update to authenticated
  using (private.can_manage_farm(farm_id)) with check (private.can_manage_farm(farm_id));

select private.enable_audit('public.repro_batches');
select private.enable_audit('public.repro_batch_steps');
select private.enable_audit('public.repro_batch_animals');

-- -----------------------------------------------------------------------------
-- Criar o lote: copia o modelo, monta a agenda e inclui as vacas.
-- p_data: { name, protocol_id, start_date, notes, animals: [{ animal_id, semen_id }] }
-- -----------------------------------------------------------------------------
create or replace function public.create_repro_batch(p_id uuid, p_farm uuid, p_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.repro_protocols;
  v_inicio date := (p_data ->> 'start_date')::date;
  v_dia_iatf integer;
  v_passo public.repro_protocol_steps;
  v_novo uuid;
  v_vaca jsonb;
begin
  if not private.can_manage_farm(p_farm) then
    raise exception 'Só o Administrador cria lotes.' using errcode = '42501';
  end if;
  select * into p from public.repro_protocols
  where id = (p_data ->> 'protocol_id')::uuid and farm_id = p_farm;
  if not found then
    raise exception 'Modelo de protocolo não encontrado nesta fazenda.' using errcode = '23514';
  end if;
  if not p.active then
    raise exception 'Este modelo está desativado.' using errcode = '23514';
  end if;
  if v_inicio is null then
    raise exception 'Informe a data do D0.' using errcode = '23514';
  end if;
  if jsonb_array_length(coalesce(p_data -> 'animals', '[]'::jsonb)) = 0 then
    raise exception 'Escolha pelo menos uma vaca.' using errcode = '23514';
  end if;

  insert into public.repro_batches (id, farm_id, name, protocol_id, protocol_name, start_date,
    bull_exposure, bull_days_after_ai, diagnosis_days_after_ai, notes)
  values (p_id, p_farm, btrim(p_data ->> 'name'), p.id, p.name, v_inicio,
    p.bull_exposure, p.bull_days_after_ai, p.diagnosis_days_after_ai,
    nullif(btrim(coalesce(p_data ->> 'notes', '')), ''));

  for v_passo in select * from public.repro_protocol_steps where protocol_id = p.id order by day loop
    v_novo := gen_random_uuid();
    insert into public.repro_batch_steps (id, farm_id, batch_id, day, name, kind, due_on)
    values (v_novo, p_farm, p_id, v_passo.day, v_passo.name,
            case when v_passo.is_ai then 'iatf' else 'passo' end, v_inicio + v_passo.day);
    insert into public.repro_batch_step_products (farm_id, step_id, stock_item_id, dose_per_animal)
    select p_farm, v_novo, sp.stock_item_id, sp.dose_per_animal
    from public.repro_step_products sp where sp.step_id = v_passo.id;
    if v_passo.is_ai then v_dia_iatf := v_passo.day; end if;
  end loop;

  if p.bull_exposure then
    insert into public.repro_batch_steps (farm_id, batch_id, day, name, kind, due_on)
    values (p_farm, p_id, v_dia_iatf + p.bull_days_after_ai, 'Repasse: colocar o touro', 'repasse',
            v_inicio + v_dia_iatf + p.bull_days_after_ai);
  end if;
  insert into public.repro_batch_steps (farm_id, batch_id, day, name, kind, due_on)
  values (p_farm, p_id, v_dia_iatf + p.diagnosis_days_after_ai,
          case when p.bull_exposure then 'Tirar o touro e diagnóstico' else 'Diagnóstico de prenhez' end,
          'diagnostico', v_inicio + v_dia_iatf + p.diagnosis_days_after_ai);

  for v_vaca in select * from jsonb_array_elements(p_data -> 'animals') loop
    insert into public.repro_batch_animals (farm_id, batch_id, animal_id, semen_id)
    values (p_farm, p_id, (v_vaca ->> 'animal_id')::uuid, nullif(v_vaca ->> 'semen_id', '')::uuid);
  end loop;
  return p_id;
end;
$$;
comment on function public.create_repro_batch is 'Cria o lote de IATF copiando o modelo e montando a agenda.';
revoke all on function public.create_repro_batch(uuid, uuid, jsonb) from public, anon;
grant execute on function public.create_repro_batch(uuid, uuid, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- Marcar um passo comum como feito (qualquer pessoa da fazenda): grava quem e
-- quando e dá saída no estoque de cada produto (dose × vacas no lote).
-- IATF, repasse e diagnóstico têm lançamento próprio (próximas etapas).
-- -----------------------------------------------------------------------------
create or replace function public.complete_repro_batch_step(p_step uuid, p_date date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.repro_batch_steps;
  b public.repro_batches;
  v_vacas integer;
  v_prod record;
begin
  select * into s from public.repro_batch_steps where id = p_step for update;
  if not found or not private.can_access_farm(s.farm_id) then
    raise exception 'Passo não encontrado.' using errcode = '23514';
  end if;
  select * into b from public.repro_batches where id = s.batch_id;
  if b.status <> 'ativo' then
    raise exception 'Este lote não está mais em andamento.' using errcode = '23514';
  end if;
  if s.kind <> 'passo' then
    raise exception 'Este passo tem lançamento próprio.' using errcode = '23514';
  end if;
  if s.done_on is not null then
    raise exception 'Este passo já foi marcado como feito.' using errcode = '23514';
  end if;
  if p_date is null or p_date > current_date + 1 then
    raise exception 'Informe a data em que o passo foi feito.' using errcode = '23514';
  end if;
  select count(*) into v_vacas from public.repro_batch_animals
  where batch_id = s.batch_id and removed_on is null;
  if v_vacas = 0 then
    raise exception 'O lote não tem vacas.' using errcode = '23514';
  end if;

  update public.repro_batch_steps
  set done_on = p_date, done_by = auth.uid(), done_at = now()
  where id = s.id;

  for v_prod in
    select sp.stock_item_id, sp.dose_per_animal from public.repro_batch_step_products sp where sp.step_id = s.id
  loop
    insert into public.stock_movements (farm_id, item_id, kind, quantity, notes)
    values (s.farm_id, v_prod.stock_item_id, 'saida', -(v_prod.dose_per_animal * v_vacas),
            left(format('Lote %s — D%s (%s %s)', b.name, s.day, v_vacas,
                        case when v_vacas = 1 then 'vaca' else 'vacas' end), 500));
  end loop;
end;
$$;
comment on function public.complete_repro_batch_step is 'Marca o passo do lote como feito e dá saída dos produtos no estoque.';
revoke all on function public.complete_repro_batch_step(uuid, date) from public, anon;
grant execute on function public.complete_repro_batch_step(uuid, date) to authenticated;
