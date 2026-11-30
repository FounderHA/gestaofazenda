-- =============================================================================
-- Revisão do Rebanho (Etapa 13B): marca de Matriz no animal (fêmea ou macho).
-- =============================================================================

alter table public.animals add column is_matrix boolean not null default false;
comment on column public.animals.is_matrix is 'Animal é matriz (reprodução). Vale para fêmea e macho.';

grant insert (is_matrix), update (is_matrix) on public.animals to authenticated;
