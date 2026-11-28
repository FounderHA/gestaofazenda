# 0003 — Papéis Master/Admin/Operador com RLS

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

O app acessa o banco diretamente (supabase-js). Permissões só no front-end
seriam contornáveis; precisam ser garantidas no banco.

## Decisão

- **Master:** `profiles.is_master = true`, fora de `farm_members`. Acesso
  total a todas as fazendas. Não pode ser definido pelo app (coluna protegida
  por gatilho/política; só migração ou painel).
- **Admin / Operador:** `farm_members.role`, por fazenda.
- Funções SQL `security definer` estáveis: `is_master()`,
  `has_farm_role(farm_id, roles[])`, usadas em todas as políticas. Ficam no
  schema `private`, que não é exposto pela API (implementado na Etapa 3).
- RLS habilitado em **todas** as tabelas, sem exceção; Storage com políticas
  por fazenda (caminho `farm_id/...`).
- Matriz de permissões: ver `docs/especificacao.md` §2.1.
- **Testes pgTAP** obrigatórios no CI: para cada tabela, o que cada papel
  pode e **não** pode fazer, incluindo usuário de outra fazenda.

## Consequências

- Segurança independe do front-end.
- Toda nova tabela exige políticas e testes antes do merge.
