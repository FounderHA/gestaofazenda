-- =============================================================================
-- Reprodução — Etapa 4 (especificação §14.5): lançar a IATF e o repasse.
--   IATF: registra a inseminação de cada vaca (evento do animal ligado ao
--   lote), desconta o sêmen, dá saída dos produtos do passo e tira do lote
--   as vacas não inseminadas. Se a IATF for feita em outra data, o repasse e
--   o diagnóstico andam junto.
--   Repasse: touro (macho do Rebanho) e as vacas que ficam com ele.
-- Qualquer pessoa da fazenda lança (é quem está no curral).
-- =============================================================================

-- Evento do animal ligado ao lote (inseminação feita na IATF).
alter table public.animal_events add column repro_batch_id uuid references public.repro_batches (id);
create index animal_events_lote on public.animal_events (repro_batch_id) where repro_batch_id is not null;

alter table public.repro_batch_animals
  add column ai_event_id uuid references public.animal_events (id),
  add column with_bull boolean not null default false;

alter table public.repro_batches
  add column inseminator text check (inseminator is null or char_length(btrim(inseminator)) between 1 and 80),
  add column bull_id uuid references public.animals (id);

-- -----------------------------------------------------------------------------
-- IATF. p_data: { inseminator, animals: [{ id (vaca do lote), inseminated, semen_id }] }
-- -----------------------------------------------------------------------------
create or replace function public.register_repro_batch_ai(p_step uuid, p_date date, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.repro_batch_steps;
  b public.repro_batches;
  v jsonb;
  ba public.repro_batch_animals;
  v_codigo text;
  v_semen uuid;
  v_evento uuid;
  v_feitas integer := 0;
  v_inseminador text := nullif(btrim(coalesce(p_data ->> 'inseminator', '')), '');
  v_atraso integer;
  v_prod record;
begin
  select * into s from public.repro_batch_steps where id = p_step for update;
  if not found or not private.can_access_farm(s.farm_id) then
    raise exception 'Passo não encontrado.' using errcode = '23514';
  end if;
  select * into b from public.repro_batches where id = s.batch_id for update;
  if b.status <> 'ativo' then
    raise exception 'Este lote não está mais em andamento.' using errcode = '23514';
  end if;
  if s.kind <> 'iatf' then
    raise exception 'Este passo não é a IATF.' using errcode = '23514';
  end if;
  if s.done_on is not null then
    raise exception 'A IATF deste lote já foi lançada.' using errcode = '23514';
  end if;
  if p_date is null or p_date > current_date + 1 then
    raise exception 'Informe a data da IATF.' using errcode = '23514';
  end if;
  if v_inseminador is not null and char_length(v_inseminador) > 80 then
    raise exception 'Nome do inseminador muito longo.' using errcode = '23514';
  end if;

  for v in select * from jsonb_array_elements(coalesce(p_data -> 'animals', '[]'::jsonb)) loop
    select * into ba from public.repro_batch_animals
    where id = (v ->> 'id')::uuid and batch_id = b.id and removed_on is null;
    if not found then
      raise exception 'Vaca não encontrada no lote.' using errcode = '23514';
    end if;
    select code into v_codigo from public.animals where id = ba.animal_id;

    if coalesce((v ->> 'inseminated')::boolean, false) then
      v_semen := coalesce(nullif(v ->> 'semen_id', '')::uuid, ba.semen_id);
      if v_semen is null then
        raise exception 'Vaca %: escolha o sêmen.', v_codigo using errcode = '23514';
      end if;
      begin
        insert into public.animal_events (farm_id, animal_id, kind, occurred_on, semen_id, inseminator,
                                          notes, repro_batch_id)
        values (b.farm_id, ba.animal_id, 'inseminacao', p_date, v_semen, v_inseminador,
                left('IATF — ' || b.name, 2000), b.id)
        returning id into v_evento;
      exception when others then
        raise exception 'Vaca %: %', v_codigo, sqlerrm using errcode = '23514';
      end;
      update public.repro_batch_animals set semen_id = v_semen, ai_event_id = v_evento where id = ba.id;
      v_feitas := v_feitas + 1;
    else
      update public.repro_batch_animals
      set removed_on = p_date, removed_reason = 'Não inseminada na IATF'
      where id = ba.id;
    end if;
  end loop;

  if exists (select 1 from public.repro_batch_animals where batch_id = b.id and removed_on is null and ai_event_id is null) then
    raise exception 'Marque todas as vacas do lote (inseminada ou não).' using errcode = '23514';
  end if;
  if v_feitas = 0 then
    raise exception 'Nenhuma vaca inseminada. Se o lote não vai seguir, cancele o lote.' using errcode = '23514';
  end if;

  update public.repro_batch_steps set done_on = p_date, done_by = auth.uid(), done_at = now() where id = s.id;
  update public.repro_batches set inseminator = v_inseminador where id = b.id;

  -- IATF em outra data: repasse e diagnóstico andam junto.
  v_atraso := p_date - s.due_on;
  if v_atraso <> 0 then
    update public.repro_batch_steps set due_on = due_on + v_atraso
    where batch_id = b.id and kind in ('repasse', 'diagnostico') and done_on is null;
  end if;

  for v_prod in
    select sp.stock_item_id, sp.dose_per_animal from public.repro_batch_step_products sp where sp.step_id = s.id
  loop
    insert into public.stock_movements (farm_id, item_id, kind, quantity, notes)
    values (s.farm_id, v_prod.stock_item_id, 'saida', -(v_prod.dose_per_animal * v_feitas),
            left(format('Lote %s — IATF (%s %s)', b.name, v_feitas,
                        case when v_feitas = 1 then 'vaca' else 'vacas' end), 500));
  end loop;
end;
$$;
comment on function public.register_repro_batch_ai is 'Lança a IATF do lote: inseminação de cada vaca, sêmen e estoque.';
revoke all on function public.register_repro_batch_ai(uuid, date, jsonb) from public, anon;
grant execute on function public.register_repro_batch_ai(uuid, date, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- Repasse. p_data: { bull_id, animals: [ids das vacas do lote que ficam com o touro] }
-- -----------------------------------------------------------------------------
create or replace function public.start_repro_batch_bull(p_step uuid, p_date date, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.repro_batch_steps;
  b public.repro_batches;
  t public.animals;
  v_ids uuid[];
  v_total integer;
begin
  select * into s from public.repro_batch_steps where id = p_step for update;
  if not found or not private.can_access_farm(s.farm_id) then
    raise exception 'Passo não encontrado.' using errcode = '23514';
  end if;
  select * into b from public.repro_batches where id = s.batch_id for update;
  if b.status <> 'ativo' then
    raise exception 'Este lote não está mais em andamento.' using errcode = '23514';
  end if;
  if s.kind <> 'repasse' then
    raise exception 'Este passo não é o repasse.' using errcode = '23514';
  end if;
  if s.done_on is not null then
    raise exception 'O repasse deste lote já foi lançado.' using errcode = '23514';
  end if;
  if not exists (select 1 from public.repro_batch_steps where batch_id = b.id and kind = 'iatf' and done_on is not null) then
    raise exception 'Lance a IATF antes do repasse.' using errcode = '23514';
  end if;
  if p_date is null or p_date > current_date + 1 then
    raise exception 'Informe a data do repasse.' using errcode = '23514';
  end if;
  select * into t from public.animals where id = nullif(p_data ->> 'bull_id', '')::uuid and deleted_at is null;
  if not found or t.farm_id <> b.farm_id or t.sex <> 'macho' or t.status <> 'na_fazenda' then
    raise exception 'Escolha um touro (macho na fazenda) do Rebanho.' using errcode = '23514';
  end if;

  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(coalesce(p_data -> 'animals', '[]'::jsonb)) x;
  update public.repro_batch_animals set with_bull = true
  where batch_id = b.id and removed_on is null and id = any (coalesce(v_ids, '{}'));
  get diagnostics v_total = row_count;
  if v_total = 0 then
    raise exception 'Escolha as vacas que ficam com o touro.' using errcode = '23514';
  end if;

  update public.repro_batches set bull_id = t.id where id = b.id;
  update public.repro_batch_steps set done_on = p_date, done_by = auth.uid(), done_at = now() where id = s.id;
end;
$$;
comment on function public.start_repro_batch_bull is 'Lança o repasse: touro do lote e vacas que ficam com ele.';
revoke all on function public.start_repro_batch_bull(uuid, date, jsonb) from public, anon;
grant execute on function public.start_repro_batch_bull(uuid, date, jsonb) to authenticated;
