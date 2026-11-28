# GestãoFazenda

Sistema de gestão para fazendas de pecuária: rebanho, reprodução, leite,
atividades, estoque e despesas. Roda no navegador do PC e pode ser instalado
no celular (Android/iOS) como app (PWA).

## Documentação

- [Especificação funcional](docs/especificacao.md)
- [Decisões de arquitetura (ADRs)](docs/decisoes/README.md)
- [Roteiro de desenvolvimento](docs/roteiro.md)

## Stack

React + Vite + TypeScript · Tailwind + shadcn/ui · PWA ·
Supabase (PostgreSQL, Auth, Storage, RLS) · Cloudflare Pages · GitHub Actions

## Pré-requisitos (desenvolvimento)

- Git
- Node.js LTS
- Docker Desktop (para o Supabase local)
- VS Code (recomendado)

## Comandos

```powershell
npm install          # instala as dependências (primeira vez)
npm run dev          # app em modo desenvolvimento: http://localhost:5173
npm run build        # gera a versão de produção em dist/
npm run preview      # serve a versão de produção (testa o PWA): http://localhost:4173
npm run verificar    # formatação + lint + tipos + testes (o mesmo que o CI)
npm run format       # formata o código
npm run icones       # regenera os ícones do PWA a partir de public/favicon.svg
```

### Banco de dados local (precisa do Docker Desktop aberto)

```powershell
npm run db:iniciar   # sobe o Supabase local (Postgres + Auth): http://127.0.0.1:54321
npm run db:resetar   # recria o banco aplicando todas as migrações
npm run db:testar    # testes de permissão (pgTAP)
npm run db:lint      # procura erros nas funções SQL
npm run db:parar     # desliga o Supabase local
npm run db:tipos     # regenera src/lib/database.types.ts a partir do banco local
```

Com o banco local ligado, `npm run dev` já entra no Supabase local
(`.env.development`). Usuários de teste (senha `teste1234`), criados por
`supabase/seed.sql`: `master@local.test`, `admin@local.test` (duas fazendas),
`operador@local.test` e `semfazenda@local.test`.

## Estrutura

```
src/
  app/          rotas, navegação e provedores globais
  components/   layout e componentes de interface (ui/ = padrão shadcn)
  lib/          utilitários e regras sem interface
  pages/        telas
  test/         configuração dos testes
supabase/
  functions/    Edge Functions (ex.: admin-usuarios: criar conta, redefinir senha)
  migrations/   alterações do banco, em ordem (nunca editar uma já aplicada em produção)
  tests/        testes de permissão (pgTAP)
docs/           especificação, decisões e roteiro
```

## Publicação

- **App:** Cloudflare Pages, ligada ao GitHub. Cada merge na `main` publica o
  app; cada PR ganha um endereço de prévia. Build `npm run build`, saída `dist`.
  Cabeçalhos de cache e segurança em `public/_headers`.
- **Banco e funções:** projeto Supabase `GestãoFazenda` (São Paulo). O workflow
  "Deploy do Supabase" aplica as migrações e publica as Edge Functions após o merge.

## Fluxo de trabalho

- `main` protegida; todo trabalho em branch `tipo/descricao`
  (ex.: `feat/cadastro-animal`, `fix/saldo-estoque`, `docs/adr-0008`).
- Commits no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/)
  (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`).
- Todo merge passa por PR com CI verde (`.github/workflows/ci.yml`: app + banco).
- Mudança de banco = nova migração em `supabase/migrations/` + testes de RLS.
- Mudança de escopo = atualizar `docs/especificacao.md` no mesmo PR.
