-- =============================================================================
-- Etapa 7B — Rebanho: sêmen, eventos do animal (situação, reprodução, parto,
-- observações). Especificação §6.3, §6.4, §6.6; ADR 0006 (históricos
-- imutáveis: erro se corrige com novo lançamento).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Sêmen (por fazenda — as doses ficam fisicamente na fazenda). Só o Master cadastra.
-- -----------------------------------------------------------------------------
create table public.semen (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  code text not null check (char_length(btrim(code)) between 1 and 40),
  bull_name text not null check (char_length(btrim(bull_name)) between 1 and 80),
  bull_registry text check (bull_registry is null or char_length(btrim(bull_registry)) between 1 and 60),
  breed_id uuid references public.breeds (id),
  supplier text check (supplier is null or char_length(btrim(supplier)) between 1 and 120),
  purchase_date date,
  doses_purchased integer not null check (doses_purchased between 1 and 100000),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz
);
comment on table public.semen is 'Sêmen comprado (por fazenda). Saldo de doses = compradas − inseminações.';
create unique index semen_codigo_por_fazenda on public.semen (farm_id, lower(btrim(code))) where deleted_at is null;

create trigger semen_audit_columns
  before insert or update on public.semen
  for each row execute function private.set_audit_columns();

revoke all on public.semen from anon, authenticated;
grant select, insert, update on public.semen to authenticated;
alter table public.semen enable row level security;

create policy semen_select on public.semen for select to authenticated
  using (private.can_access_farm(farm_id));
create policy semen_insert on public.semen for insert to authenticated
  with check ((select private.is_master()));
create policy semen_update on public.semen for update to authenticated
  using ((select private.is_master())) with check ((select private.is_master()));

select private.enable_audit('public.semen');

-- Pai do animal pode ser um sêmen (em vez de um macho da fazenda).
alter table public.animals add column father_semen_id uuid references public.semen (id);
alter table public.animals add constraint animals_um_pai check (father_id is null or father_semen_id is null);
grant insert (father_semen_id), update (father_semen_id) on public.animals to authenticated;

-- -----------------------------------------------------------------------------
-- Eventos do animal (somente inserção)
-- -----------------------------------------------------------------------------
create table public.animal_events (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  animal_id uuid not null references public.animals (id),
  kind text not null check (kind in ('situacao', 'inseminacao', 'diagnostico', 'parto', 'observacao')),
  occurred_on date not null check (occurred_on <= (now() at time zone 'America/Sao_Paulo')::date),
  -- situacao
  new_status text check (new_status in ('na_fazenda', 'vendida', 'abatida', 'morta', 'desaparecida')),
  buyer text check (buyer is null or char_length(btrim(buyer)) between 1 and 120),
  weight_kg numeric(8, 2) check (weight_kg is null or weight_kg > 0),
  price numeric(12, 2) check (price is null or price >= 0),
  cause text check (cause is null or char_length(btrim(cause)) between 1 and 200),
  -- inseminacao
  semen_id uuid references public.semen (id),
  inseminator text check (inseminator is null or char_length(btrim(inseminator)) between 1 and 80),
  expected_calving date,
  -- diagnostico
  pregnant boolean,
  -- parto
  calf_id uuid references public.animals (id),
  -- todos
  notes text check (notes is null or char_length(btrim(notes)) between 1 and 2000),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint animal_events_dados check (
    case kind
      when 'situacao' then new_status is not null
      when 'inseminacao' then semen_id is not null
      when 'diagnostico' then pregnant is not null
      when 'parto' then calf_id is not null
      when 'observacao' then notes is not null
    end
  )
);
comment on table public.animal_events is 'Histórico do animal. Somente inserção; atualiza situação e estado reprodutivo.';
create index animal_events_animal on public.animal_events (animal_id, occurred_on desc, created_at desc);
create index animal_events_fazenda_tipo on public.animal_events (farm_id, kind, occurred_on desc);

create trigger animal_events_audit_columns
  before insert or update on public.animal_events
  for each row execute function private.set_audit_columns();

create trigger animal_events_imutavel
  before update or delete on public.animal_events
  for each row execute function private.forbid_change();

-- Valida o evento e aplica o efeito no animal.
create or replace function private.apply_animal_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.animals;
  v_saldo integer;
begin
  select * into a from public.animals where id = new.animal_id and deleted_at is null for update;
  if not found then
    raise exception 'Animal não encontrado.' using errcode = '23503';
  end if;
  if new.farm_id <> a.farm_id then
    raise exception 'O evento precisa ser da mesma fazenda do animal.' using errcode = '23514';
  end if;

  if new.kind = 'situacao' then
    if new.new_status = a.status then
      raise exception 'O animal já está nesta situação.' using errcode = '23514';
    end if;
    if a.status in ('vendida', 'abatida', 'morta') then
      raise exception 'Animal vendido, abatido ou morto não muda mais de situação.' using errcode = '23514';
    end if;
    if a.status = 'desaparecida' and new.new_status <> 'na_fazenda' then
      raise exception 'Animal desaparecido só pode voltar para "Na fazenda".' using errcode = '23514';
    end if;
    -- Só guarda os dados que fazem sentido para cada situação.
    if new.new_status <> 'vendida' then
      new.buyer := null; new.weight_kg := null; new.price := null;
    end if;
    if new.new_status <> 'morta' then
      new.cause := null;
    end if;
    update public.animals set status = new.new_status where id = a.id;

  elsif new.kind = 'inseminacao' then
    if a.sex <> 'femea' or a.status <> 'na_fazenda' then
      raise exception 'Só fêmeas ativas podem ser inseminadas.' using errcode = '23514';
    end if;
    if a.repro_status = 'prenha' then
      raise exception 'A fêmea está prenha. Registre o parto ou um diagnóstico negativo antes.' using errcode = '23514';
    end if;
    select s.doses_purchased - (
      select count(*) from public.animal_events e where e.semen_id = s.id and e.kind = 'inseminacao'
    ) into v_saldo
    from public.semen s
    where s.id = new.semen_id and s.farm_id = new.farm_id and s.deleted_at is null;
    if v_saldo is null then
      raise exception 'Sêmen não encontrado nesta fazenda.' using errcode = '23503';
    end if;
    if v_saldo <= 0 then
      raise exception 'Este sêmen não tem mais doses.' using errcode = '23514';
    end if;
    new.expected_calving := new.occurred_on + 283;
    new.pregnant := null; new.calf_id := null;
    update public.animals set repro_status = 'inseminada' where id = a.id;

  elsif new.kind = 'diagnostico' then
    if a.repro_status <> 'inseminada' then
      raise exception 'Diagnóstico só para fêmea inseminada.' using errcode = '23514';
    end if;
    update public.animals set repro_status = case when new.pregnant then 'prenha' else 'vazia' end where id = a.id;

  elsif new.kind = 'parto' then
    if a.sex <> 'femea' then
      raise exception 'Parto só para fêmeas.' using errcode = '23514';
    end if;
    if not exists (select 1 from public.animals c where c.id = new.calf_id and c.mother_id = a.id) then
      raise exception 'O bezerro precisa ter esta fêmea como mãe.' using errcode = '23514';
    end if;
    update public.animals set repro_status = 'vazia' where id = a.id;
  end if;

  return new;
end;
$$;

create trigger animal_events_aplicar
  before insert on public.animal_events
  for each row execute function private.apply_animal_event();

-- Cadastrar um bezerro de mãe prenha registra o parto no histórico dela.
create or replace function private.register_birth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.mother_id is not null
     and exists (select 1 from public.animals m where m.id = new.mother_id and m.repro_status = 'prenha') then
    insert into public.animal_events (farm_id, animal_id, kind, occurred_on, calf_id)
    values (new.farm_id, new.mother_id, 'parto',
            coalesce(new.birth_date, (now() at time zone 'America/Sao_Paulo')::date), new.id);
  end if;
  return null;
end;
$$;

create trigger animals_registrar_parto
  after insert on public.animals
  for each row execute function private.register_birth();

-- Pai por sêmen precisa ser da mesma fazenda (validação junto às demais regras do animal).
create or replace function private.guard_animal_semen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.father_semen_id is not null and not exists (
    select 1 from public.semen s where s.id = new.father_semen_id and s.farm_id = new.farm_id
  ) then
    raise exception 'O sêmen precisa ser da mesma fazenda.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger animals_guard_semen
  before insert or update of father_semen_id on public.animals
  for each row execute function private.guard_animal_semen();

-- Privilégios e RLS: Admin/Master lançam; Operador consulta; ninguém altera/apaga.
revoke all on public.animal_events from anon, authenticated;
grant select on public.animal_events to authenticated;
grant insert (id, farm_id, animal_id, kind, occurred_on, new_status, buyer, weight_kg, price, cause,
              semen_id, inseminator, pregnant, notes)
  on public.animal_events to authenticated;
alter table public.animal_events enable row level security;

create policy animal_events_select on public.animal_events for select to authenticated
  using (private.can_access_farm(farm_id));
create policy animal_events_insert on public.animal_events for insert to authenticated
  with check (private.can_manage_farm(farm_id));

select private.enable_audit('public.animal_events');

-- Saldo de doses de cada sêmen.
create view public.semen_balance with (security_invoker = true) as
select
  s.id,
  s.farm_id,
  s.doses_purchased,
  s.doses_purchased - count(e.id)::integer as doses_left
from public.semen s
left join public.animal_events e on e.semen_id = s.id and e.kind = 'inseminacao'
where s.deleted_at is null
group by s.id;

revoke all on public.semen_balance from anon, authenticated;
grant select on public.semen_balance to authenticated;

revoke all on function private.apply_animal_event(), private.register_birth(), private.guard_animal_semen() from public;
