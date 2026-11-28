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

## Estrutura

```
src/
  app/          rotas, navegação e provedores globais
  components/   layout e componentes de interface (ui/ = padrão shadcn)
  lib/          utilitários e regras sem interface
  pages/        telas
  test/         configuração dos testes
docs/           especificação, decisões e roteiro
```

## Fluxo de trabalho

- `main` protegida; todo trabalho em branch `tipo/descricao`
  (ex.: `feat/cadastro-animal`, `fix/saldo-estoque`, `docs/adr-0008`).
- Commits no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/)
  (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`).
- Todo merge passa por PR com CI verde.
- Mudança de banco = nova migração em `supabase/migrations/` + testes de RLS.
- Mudança de escopo = atualizar `docs/especificacao.md` no mesmo PR.
