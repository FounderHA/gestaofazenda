-- =============================================================================
-- Etapa 9 — Estoque (especificação §9).
--   suppliers        fornecedores (lista global; só o Master cadastra)
--   stock_items      itens por fazenda (só o Master cadastra); quantidade e
--                    último custo são calculados pelas movimentações
--   stock_movements  movimentações imutáveis: inicial, entrada, saída, ajuste
--   Storage "notas-fiscais": foto da nota da entrada (<fazenda>/<item>/<id>.jpg)
-- Saldo negativo é permitido (gera alerta). Erro se corrige com ajuste.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Fornecedores
-- -----------------------------------------------------------------------------
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  document text check (document is null or char_length(btrim(document)) between 1 and 20),
  phone text check (phone is null or char_length(btrim(phone)) between 1 and 30),
  city text check (city is null or char_length(btrim(city)) between 1 and 80),
  notes text check (notes is null or char_length(btrim(notes)) between 1 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.suppliers is 'Fornecedores (lista global; só o Master altera). Sem exclusão: desativa.';
create unique index suppliers_nome on public.suppliers (lower(btrim(name)));

create trigger suppliers_audit_columns
  before insert or update on public.suppliers
  for each row execute function private.set_audit_columns();

revoke all on public.suppliers from anon, authenticated;
grant select on public.suppliers to authenticated;
grant insert (id, name, document, phone, city, notes) on public.suppliers to authenticated;
grant update (name, document, phone, city, notes, active) on public.suppliers to authenticated;
alter table public.suppliers enable row level security;

create policy suppliers_select on public.suppliers for select to authenticated using (true);
create policy suppliers_insert on public.suppliers for insert to authenticated
  with check ((select private.is_master()));
create policy suppliers_update on public.suppliers for update to authenticated
  using ((select private.is_master())) with check ((select private.is_master()));

select private.enable_audit('public.suppliers');

-- -----------------------------------------------------------------------------
-- Itens de estoque (por fazenda)
-- -----------------------------------------------------------------------------
create table public.stock_items (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  type_id uuid not null references public.stock_types (id),
  unit_id uuid not null references public.units (id),
  ideal_qty numeric(12,3) check (ideal_qty is null or ideal_qty >= 0),
  min_qty numeric(12,3) check (min_qty is null or min_qty >= 0),
  quantity numeric(12,3) not null default 0,
  last_unit_cost numeric(12,2),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz
);
comment on table public.stock_items is 'Itens de estoque. quantity e last_unit_cost vêm das movimentações.';
create unique index stock_items_nome_por_fazenda
  on public.stock_items (farm_id, lower(btrim(name))) where deleted_at is null;
create index stock_items_fazenda on public.stock_items (farm_id) where deleted_at is null;

create trigger stock_items_audit_columns
  before insert or update on public.stock_items
  for each row execute function private.set_audit_columns();

create or replace function private.guard_stock_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.farm_id <> old.farm_id then
    raise exception 'A fazenda do item não pode ser alterada.' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    new.quantity := 0;
    new.last_unit_cost := null;
  end if;
  return new;
end;
$$;

create trigger stock_items_guard
  before insert or update on public.stock_items
  for each row execute function private.guard_stock_item();

-- -----------------------------------------------------------------------------
-- Movimentações (somente inserção)
-- quantity é a variação do saldo: positiva em inicial/entrada, negativa em
-- saída, qualquer sinal (≠ 0) em ajuste.
-- -----------------------------------------------------------------------------
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id),
  item_id uuid not null references public.stock_items (id),
  kind text not null check (kind in ('inicial', 'entrada', 'saida', 'ajuste')),
  quantity numeric(12,3) not null,
  unit_cost numeric(12,2) check (unit_cost is null or unit_cost >= 0),
  purchase_date date,
  supplier_id uuid references public.suppliers (id),
  invoice_number text check (invoice_number is null or char_length(btrim(invoice_number)) between 1 and 60),
  invoice_path text,
  invoice_thumb_path text,
  notes text check (notes is null or char_length(btrim(notes)) between 1 and 500),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint stock_movements_sinal check (
    case kind
      when 'inicial' then quantity >= 0
      when 'entrada' then quantity > 0
      when 'saida' then quantity < 0
      else quantity <> 0
    end
  ),
  constraint stock_movements_entrada check (
    kind <> 'entrada' or (unit_cost is not null and purchase_date is not null)
  ),
  constraint stock_movements_ajuste check (kind <> 'ajuste' or notes is not null),
  constraint stock_movements_nota check (
    (invoice_path is null and invoice_thumb_path is null)
    or (kind = 'entrada'
        and invoice_path like farm_id::text || '/' || item_id::text || '/%'
        and invoice_thumb_path like farm_id::text || '/' || item_id::text || '/%')
  ),
  constraint stock_movements_so_entrada check (
    kind = 'entrada' or (supplier_id is null and invoice_number is null and purchase_date is null)
  )
);
comment on table public.stock_movements is 'Movimentações do estoque. Somente inserção; atualizam o saldo do item.';
create index stock_movements_item on public.stock_movements (item_id, created_at desc);

create trigger stock_movements_audit_columns
  before insert or update on public.stock_movements
  for each row execute function private.set_audit_columns();

create trigger stock_movements_imutavel
  before update or delete on public.stock_movements
  for each row execute function private.forbid_change();

-- Regras: mesmo item e fazenda; só Admin/Master fazem inicial, entrada e
-- ajuste; a inicial só vale antes de qualquer outra; atualiza saldo e custo.
create or replace function private.apply_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  i public.stock_items;
begin
  select * into i from public.stock_items where id = new.item_id and deleted_at is null for update;
  if not found then
    raise exception 'Item de estoque não encontrado.' using errcode = '23503';
  end if;
  if new.farm_id <> i.farm_id then
    raise exception 'A movimentação precisa ser da mesma fazenda do item.' using errcode = '23514';
  end if;
  if new.kind <> 'saida' and not private.can_manage_farm(i.farm_id) then
    raise exception 'Só o Administrador registra entrada, ajuste ou estoque inicial.' using errcode = '42501';
  end if;
  if new.kind = 'inicial' and exists (select 1 from public.stock_movements m where m.item_id = new.item_id) then
    raise exception 'O estoque inicial só pode ser lançado antes de outras movimentações. Use um ajuste.'
      using errcode = '23514';
  end if;

  update public.stock_items
  set quantity = quantity + new.quantity,
      last_unit_cost = case
        when new.kind in ('inicial', 'entrada') and new.unit_cost is not null then new.unit_cost
        else last_unit_cost
      end
  where id = i.id;
  return new;
end;
$$;

create trigger stock_movements_aplicar
  before insert on public.stock_movements
  for each row execute function private.apply_stock_movement();

-- -----------------------------------------------------------------------------
-- Privilégios e RLS
-- -----------------------------------------------------------------------------
revoke all on public.stock_items, public.stock_movements from anon, authenticated;

grant select on public.stock_items to authenticated;
grant insert (id, farm_id, name, type_id, unit_id, ideal_qty, min_qty) on public.stock_items to authenticated;
grant update (name, type_id, unit_id, ideal_qty, min_qty, deleted_at) on public.stock_items to authenticated;

grant select on public.stock_movements to authenticated;
grant insert (id, farm_id, item_id, kind, quantity, unit_cost, purchase_date, supplier_id,
              invoice_number, invoice_path, invoice_thumb_path, notes)
  on public.stock_movements to authenticated;

alter table public.stock_items enable row level security;
alter table public.stock_movements enable row level security;

create policy stock_items_select on public.stock_items for select to authenticated
  using (private.can_access_farm(farm_id));
create policy stock_items_insert on public.stock_items for insert to authenticated
  with check ((select private.is_master()));
create policy stock_items_update on public.stock_items for update to authenticated
  using ((select private.is_master())) with check ((select private.is_master()));

create policy stock_movements_select on public.stock_movements for select to authenticated
  using (private.can_access_farm(farm_id));
create policy stock_movements_insert on public.stock_movements for insert to authenticated
  with check (private.can_access_farm(farm_id));

select private.enable_audit('public.stock_items');
select private.enable_audit('public.stock_movements');

-- -----------------------------------------------------------------------------
-- Foto da nota fiscal (só Admin/Master enviam e veem)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notas-fiscais', 'notas-fiscais', false, 3145728, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

create policy notas_fiscais_ler on storage.objects for select to authenticated
  using (
    bucket_id = 'notas-fiscais'
    and private.can_manage_farm(private.uuid_or_null((storage.foldername(name))[1]))
  );
create policy notas_fiscais_enviar on storage.objects for insert to authenticated
  with check (
    bucket_id = 'notas-fiscais'
    and private.can_manage_farm(private.uuid_or_null((storage.foldername(name))[1]))
  );

-- -----------------------------------------------------------------------------
-- Medicação do animal: o remédio pode vir da lista de itens do estoque
-- (não gera saída; a saída é manual — especificação §6.5).
-- -----------------------------------------------------------------------------
alter table public.animal_events add column stock_item_id uuid references public.stock_items (id);
grant insert (stock_item_id) on public.animal_events to authenticated;

create or replace function private.guard_event_stock_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.stock_item_id is not null then
    if new.kind <> 'medicacao' then
      new.stock_item_id := null;
    elsif not exists (
      select 1 from public.stock_items s where s.id = new.stock_item_id and s.farm_id = new.farm_id
    ) then
      raise exception 'O remédio precisa ser um item do estoque desta fazenda.' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger animal_events_item_estoque
  before insert on public.animal_events
  for each row execute function private.guard_event_stock_item();

revoke all on function private.guard_stock_item(), private.apply_stock_movement(),
  private.guard_event_stock_item() from public;
