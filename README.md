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

> Instruções de instalação e execução serão adicionadas na Etapa 2.

## Fluxo de trabalho

- `main` protegida; todo trabalho em branch `tipo/descricao`
  (ex.: `feat/cadastro-animal`, `fix/saldo-estoque`, `docs/adr-0008`).
- Commits no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/)
  (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`).
- Todo merge passa por PR com CI verde.
- Mudança de banco = nova migração em `supabase/migrations/` + testes de RLS.
- Mudança de escopo = atualizar `docs/especificacao.md` no mesmo PR.
