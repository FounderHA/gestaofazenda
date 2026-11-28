-- =============================================================================
-- Etapa 5B — Painel do Master.
--   * E-mail no perfil (cópia de auth.users), para o Master listar as contas.
--   * Novos tipos de evento: conta criada e senha redefinida.
-- Criar conta e redefinir senha ficam na Edge Function "admin-usuarios", que
-- usa a chave secreta do Supabase (nunca vai para o app).
-- =============================================================================

-- E-mail no perfil, mantido pelo banco a partir do Auth.
alter table public.profiles add column email text not null default '';

update public.profiles p
set email = coalesce(u.email, '')
from auth.users u
where u.id = p.id;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.email, ''));
  return new;
end;
$$;

create or replace function private.sync_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function private.sync_user_email();

revoke all on function private.sync_user_email() from public;

-- Novos eventos do app.
alter table public.app_events drop constraint app_events_event_type_check;
alter table public.app_events add constraint app_events_event_type_check check (
  event_type in (
    'login', 'logout', 'login_falhou', 'sincronizacao', 'cancelamento', 'exclusao',
    'conta_criada', 'senha_redefinida'
  )
);
