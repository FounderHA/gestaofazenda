-- =============================================================================
-- Leite — correção de produção lançada errada (especificação §8).
--   Os lançamentos continuam imutáveis: corrigir cria um lançamento
--   "correcao" ligado à produção errada, no mesmo dia, com a diferença
--   (ex.: lançou 1.000, eram 100 → correção de −900). Assim a produção do
--   dia e o montante ficam certos e o histórico mostra o que aconteceu.
--   Só Admin/Master corrige (como o ajuste).
-- =============================================================================

alter table public.milk_entries add column corrects_id uuid references public.milk_entries (id);
create index milk_entries_correcoes on public.milk_entries (corrects_id) where corrects_id is not null;

alter table public.milk_entries drop constraint milk_entries_kind_check;
alter table public.milk_entries add constraint milk_entries_kind_check
  check (kind in ('producao', 'venda', 'perda', 'ajuste', 'correcao'));

alter table public.milk_entries drop constraint milk_entries_sinal;
alter table public.milk_entries add constraint milk_entries_sinal check (
  case kind
    when 'producao' then liters > 0
    when 'ajuste' then liters <> 0
    when 'correcao' then liters <> 0
    else liters < 0
  end
);
alter table public.milk_entries add constraint milk_entries_correcao
  check ((kind = 'correcao') = (corrects_id is not null));

comment on table public.milk_entries is
  'Lançamentos do leite (tanque). Somente inserção; montante = soma. Correção = lançamento ligado à produção errada.';

create or replace function private.guard_milk_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.milk_entries;
  v_atual numeric;
begin
  if new.kind = 'ajuste' and not private.can_manage_farm(new.farm_id) then
    raise exception 'Só o Administrador faz ajuste no leite.' using errcode = '42501';
  end if;

  if new.kind = 'correcao' then
    if not private.can_manage_farm(new.farm_id) then
      raise exception 'Só o Administrador corrige lançamentos do leite.' using errcode = '42501';
    end if;
    select * into p from public.milk_entries where id = new.corrects_id for update;
    if not found or p.farm_id <> new.farm_id or p.kind <> 'producao' then
      raise exception 'Só dá para corrigir um lançamento de produção desta fazenda.' using errcode = '23514';
    end if;
    -- Valor atual da produção (com as correções anteriores) + esta correção.
    select p.liters + coalesce(sum(c.liters), 0) into v_atual
    from public.milk_entries c where c.corrects_id = p.id;
    if v_atual + new.liters < 0 then
      raise exception 'A produção corrigida não pode ficar negativa.' using errcode = '23514';
    end if;
    new.occurred_on := p.occurred_on;
  end if;
  return new;
end;
$$;

grant insert (corrects_id) on public.milk_entries to authenticated;
