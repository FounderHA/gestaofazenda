-- =============================================================================
-- Etapa 7C (parte 1) — Pesagens e medicações no histórico do animal.
-- Especificação §6.5. Medicação: por enquanto o nome é digitado; quando o
-- estoque existir (Etapa 9), passa a vir da lista de itens do tipo Medicação.
-- Não gera saída de estoque (decisão da especificação).
-- =============================================================================

alter table public.animal_events
  add column medication text check (medication is null or char_length(btrim(medication)) between 1 and 120),
  add column dose text check (dose is null or char_length(btrim(dose)) between 1 and 60);

alter table public.animal_events drop constraint animal_events_kind_check;
alter table public.animal_events add constraint animal_events_kind_check check (
  kind in ('situacao', 'inseminacao', 'diagnostico', 'parto', 'observacao', 'pesagem', 'medicacao')
);

alter table public.animal_events drop constraint animal_events_dados;
alter table public.animal_events add constraint animal_events_dados check (
  case kind
    when 'situacao' then new_status is not null
    when 'inseminacao' then semen_id is not null
    when 'diagnostico' then pregnant is not null
    when 'parto' then calf_id is not null
    when 'observacao' then notes is not null
    when 'pesagem' then weight_kg is not null
    when 'medicacao' then medication is not null
  end
);

grant insert (medication, dose) on public.animal_events to authenticated;

-- Regras dos eventos (versão com pesagem e medicação). Cada tipo guarda só os
-- campos que lhe pertencem; os demais são descartados.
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
    if a.repro_status is distinct from 'inseminada' then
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

revoke all on function private.apply_animal_event() from public;
