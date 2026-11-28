-- =============================================================================
-- Etapa 3 — Listas fixas globais (docs/decisoes/0002; especificação §2.1, 6.6,
-- 9.1 e 10). Todos leem; só o Master cadastra ou altera. Sem exclusão: um item
-- deixa de aparecer com active = false.
-- =============================================================================

create table public.breeds (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  sort_order smallint not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.breeds is 'Raças (lista fixa global).';

create table public.stock_types (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  sort_order smallint not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.stock_types is 'Tipos de item de estoque (lista fixa global).';

create table public.units (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 30),
  abbreviation text not null check (char_length(btrim(abbreviation)) between 1 and 10),
  sort_order smallint not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.units is 'Unidades de medida do estoque (lista fixa global).';

create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  sort_order smallint not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.expense_categories is 'Categorias de despesa (lista fixa global).';

-- Nomes únicos sem diferenciar maiúsculas/minúsculas.
create unique index breeds_nome on public.breeds (lower(name));
create unique index stock_types_nome on public.stock_types (lower(name));
create unique index units_nome on public.units (lower(name));
create unique index expense_categories_nome on public.expense_categories (lower(name));

-- Colunas padrão, privilégios e RLS (iguais para as quatro listas).
do $$
declare
  t text;
begin
  foreach t in array array['breeds', 'stock_types', 'units', 'expense_categories'] loop
    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function private.set_audit_columns()',
      t || '_audit_columns', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (true)',
      t || '_select', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated
         with check ((select private.is_master()))',
      t || '_insert', t);
    execute format(
      'create policy %I on public.%I for update to authenticated
         using ((select private.is_master())) with check ((select private.is_master()))',
      t || '_update', t);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Valores iniciais (fazem parte do sistema, por isso ficam na migração)
-- -----------------------------------------------------------------------------
insert into public.breeds (name, sort_order) values
  ('Girolando', 1), ('Holandesa', 2), ('Gir', 3), ('Jersey', 4),
  ('Nelore', 5), ('Angus', 6), ('Mestiça', 7);

insert into public.stock_types (name, sort_order) values
  ('Alimentação', 1), ('Medicação', 2), ('Utilitários', 3), ('Peças Reservas', 4);

insert into public.units (name, abbreviation, sort_order) values
  ('Kg', 'kg', 1), ('Litro', 'L', 2), ('Metro', 'm', 3), ('Unidade', 'un', 4);

insert into public.expense_categories (name, sort_order) values
  ('Mão de obra', 1), ('Energia', 2), ('Combustível', 3), ('Manutenção', 4),
  ('Veterinário', 5), ('Alimentação', 6), ('Impostos', 7), ('Outros', 8);
