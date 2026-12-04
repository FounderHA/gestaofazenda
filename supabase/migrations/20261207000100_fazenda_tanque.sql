-- =============================================================================
-- Fazenda com ou sem tanque de leite (especificação §3 e §8).
-- Sem tanque, o app esconde só o leite armazenado (montante do tanque); o
-- leite estimado e os lançamentos continuam. Só o Master marca.
-- =============================================================================

alter table public.farms add column has_milk_tank boolean not null default true;
comment on column public.farms.has_milk_tank is 'A fazenda tem tanque de leite? Sem tanque, o app esconde o montante armazenado.';

-- Admin pode mudar só os dias de ordenha; nome, tanque e exclusão são do Master.
create or replace function private.guard_farm_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
     and not private.is_master()
     and (new.name is distinct from old.name
          or new.has_milk_tank is distinct from old.has_milk_tank
          or new.deleted_at is distinct from old.deleted_at)
  then
    raise exception 'Somente o Master altera o nome, o tanque de leite ou exclui uma fazenda.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
