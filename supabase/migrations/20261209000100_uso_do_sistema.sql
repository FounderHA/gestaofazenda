-- =============================================================================
-- Uso do sistema (Painel do Master): tamanho do banco, das fotos e número de
-- contas, para comparar com os limites do plano grátis do Supabase.
-- Só o Master consulta. Transferência de dados (egress) não é visível daqui:
-- o app manda para o painel do Supabase.
-- =============================================================================

create or replace function public.system_usage()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_master() then
    raise exception 'Só o Master vê o uso do sistema.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'banco_bytes', pg_database_size(current_database()),
    'fotos_bytes', coalesce((select sum((o.metadata ->> 'size')::bigint) from storage.objects o), 0),
    'fotos_qtd', (select count(*) from storage.objects),
    'contas', (select count(*) from auth.users),
    'ativos_30d', (select count(*) from auth.users u where u.last_sign_in_at > now() - interval '30 days'),
    'tabelas', (
      select coalesce(jsonb_agg(jsonb_build_object('nome', t.nome, 'bytes', t.bytes) order by t.bytes desc), '[]'::jsonb)
      from (
        select c.relname as nome, pg_total_relation_size(c.oid) as bytes
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r'
        order by 2 desc
        limit 8
      ) t
    )
  );
end;
$$;

comment on function public.system_usage() is 'Uso do sistema (banco, fotos, contas) para o Painel do Master.';

revoke all on function public.system_usage() from public, anon;
grant execute on function public.system_usage() to authenticated;
