-- =============================================================================
-- Reprodução — Etapa 5 (especificação §14.6): diagnóstico e resultados.
--   Diagnóstico único no dia previsto: cada vaca do lote fica prenha da IATF,
--   prenha do touro (só quem ficou com o touro) ou vazia. Registra o
--   diagnóstico no histórico do animal (ligado ao lote) e encerra o lote.
--   Depois disso, diagnóstico ou parto lançados na ficha do animal ficam
--   ligados ao lote da última inseminação (protocolo datado).
-- Qualquer pessoa da fazenda lança (é quem está no curral).
-- =============================================================================

alter table public.repro_batch_animals
  add column diagnosis text check (diagnosis in ('iatf', 'touro', 'vazia')),
  add column diagnosis_event_id uuid references public.animal_events (id);

-- -----------------------------------------------------------------------------
-- Eventos lançados na ficha depois do lote: diagnóstico e parto herdam o lote
-- da última inseminação do animal (se ela foi de um lote de IATF).
-- -----------------------------------------------------------------------------
create or replace function private.link_animal_event_batch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.repro_batch_id is null and new.kind in ('diagnostico', 'parto') then
    select e.repro_batch_id into new.repro_batch_id
    from public.animal_events e
    where e.animal_id = new.animal_id and e.kind = 'inseminacao' and e.occurred_on <= new.occurred_on
    order by e.occurred_on desc, e.created_at desc
    limit 1;
  end if;
  return new;
end;
$$;
revoke all on function private.link_animal_event_batch() from public;

create trigger animal_events_lote
  before insert on public.animal_events
  for each row execute function private.link_animal_event_batch();

-- -----------------------------------------------------------------------------
-- Diagnóstico. p_data: { animals: [{ id (vaca do lote), result: iatf | touro | vazia }] }
-- -----------------------------------------------------------------------------
create or replace function public.register_repro_batch_diagnosis(p_step uuid, p_date date, p_data jsonb)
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
  v_resultado text;
  v_iatf date;
  v_touro text;
  v_nota text;
  v_evento uuid;
begin
  select * into s from public.repro_batch_steps where id = p_step for update;
  if not found or not private.can_access_farm(s.farm_id) then
    raise exception 'Passo não encontrado.' using errcode = '23514';
  end if;
  select * into b from public.repro_batches where id = s.batch_id for update;
  if b.status <> 'ativo' then
    raise exception 'Este lote não está mais em andamento.' using errcode = '23514';
  end if;
  if s.kind <> 'diagnostico' then
    raise exception 'Este passo não é o diagnóstico.' using errcode = '23514';
  end if;
  if s.done_on is not null then
    raise exception 'O diagnóstico deste lote já foi lançado.' using errcode = '23514';
  end if;
  select done_on into v_iatf from public.repro_batch_steps where batch_id = b.id and kind = 'iatf';
  if v_iatf is null then
    raise exception 'Lance a IATF antes do diagnóstico.' using errcode = '23514';
  end if;
  if p_date is null then
    raise exception 'Informe a data do diagnóstico.' using errcode = '23514';
  end if;
  if p_date > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'A data do diagnóstico não pode ser no futuro.' using errcode = '23514';
  end if;
  if p_date <= v_iatf then
    raise exception 'O diagnóstico precisa ser depois da IATF (%).', to_char(v_iatf, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;
  select case when char_length(code) = 7 then left(code, 6) || '-' || right(code, 1) else code end
    into v_touro from public.animals where id = b.bull_id;

  for v in select * from jsonb_array_elements(coalesce(p_data -> 'animals', '[]'::jsonb)) loop
    select * into ba from public.repro_batch_animals
    where id = (v ->> 'id')::uuid and batch_id = b.id and removed_on is null;
    if not found then
      raise exception 'Vaca não encontrada no lote.' using errcode = '23514';
    end if;
    select code into v_codigo from public.animals where id = ba.animal_id;
    v_resultado := v ->> 'result';
    if v_resultado is null or v_resultado not in ('iatf', 'touro', 'vazia') then
      raise exception 'Vaca %: escolha o resultado.', v_codigo using errcode = '23514';
    end if;
    if v_resultado = 'touro' and not ba.with_bull then
      raise exception 'Vaca %: não ficou com o touro.', v_codigo using errcode = '23514';
    end if;
    v_nota := 'Diagnóstico do lote ' || b.name || ' — ' || case v_resultado
      when 'iatf' then 'prenha da IATF'
      when 'touro' then 'prenha do touro' || coalesce(' ' || v_touro, '') || ' (repasse)'
      else 'vazia'
    end;
    begin
      insert into public.animal_events (farm_id, animal_id, kind, occurred_on, pregnant, notes, repro_batch_id)
      values (b.farm_id, ba.animal_id, 'diagnostico', p_date, v_resultado <> 'vazia', left(v_nota, 2000), b.id)
      returning id into v_evento;
    exception when others then
      raise exception 'Vaca %: %', v_codigo, sqlerrm using errcode = '23514';
    end;
    update public.repro_batch_animals set diagnosis = v_resultado, diagnosis_event_id = v_evento where id = ba.id;
  end loop;

  if exists (select 1 from public.repro_batch_animals where batch_id = b.id and removed_on is null and diagnosis is null) then
    raise exception 'Marque o resultado de todas as vacas do lote.' using errcode = '23514';
  end if;

  update public.repro_batch_steps set done_on = p_date, done_by = auth.uid(), done_at = now() where id = s.id;
  update public.repro_batches set status = 'encerrado' where id = b.id;
end;
$$;
comment on function public.register_repro_batch_diagnosis is 'Lança o diagnóstico do lote (prenha da IATF, do touro ou vazia) e encerra o lote.';
revoke all on function public.register_repro_batch_diagnosis(uuid, date, jsonb) from public, anon;
grant execute on function public.register_repro_batch_diagnosis(uuid, date, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- Diagnóstico também para fêmea prenha (reconfirmação ou perda da prenhez
-- depois do diagnóstico do lote). Mesma função da Etapa 7C, só muda essa regra.
-- -----------------------------------------------------------------------------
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

  -- Limpa campos que não pertencem ao tipo do evento.
  if new.kind <> 'situacao' then
    new.new_status := null; new.buyer := null; new.price := null; new.cause := null;
  end if;
  if new.kind not in ('situacao', 'pesagem') then new.weight_kg := null; end if;
  if new.kind <> 'inseminacao' then
    new.semen_id := null; new.inseminator := null; new.expected_calving := null;
  end if;
  if new.kind <> 'diagnostico' then new.pregnant := null; end if;
  if new.kind <> 'parto' then new.calf_id := null; end if;
  if new.kind <> 'medicacao' then new.medication := null; new.dose := null; end if;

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
    update public.animals set repro_status = 'inseminada' where id = a.id;

  elsif new.kind = 'diagnostico' then
    if a.repro_status is null or a.repro_status not in ('inseminada', 'prenha') then
      raise exception 'Diagnóstico só para fêmea inseminada ou prenha.' using errcode = '23514';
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

  elsif new.kind in ('pesagem', 'medicacao') then
    if a.status <> 'na_fazenda' then
      raise exception 'Só animais na fazenda recebem pesagem ou medicação.' using errcode = '23514';
    end if;
    if new.kind = 'pesagem' and (new.weight_kg is null or new.weight_kg <= 0 or new.weight_kg > 3000) then
      raise exception 'Informe um peso entre 0 e 3.000 kg.' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- IATF (Etapa 4): data futura agora tem mensagem clara (o histórico do animal
-- não aceita datas futuras). Resto da função igual.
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
  if p_date is null then
    raise exception 'Informe a data da IATF.' using errcode = '23514';
  end if;
  if p_date > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'A data da IATF não pode ser no futuro.' using errcode = '23514';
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
