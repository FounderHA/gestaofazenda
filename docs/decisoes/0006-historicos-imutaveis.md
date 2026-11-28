# 0006 — Históricos imutáveis e exclusão lógica

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

Estoque, leite, pesagens e eventos dos animais precisam de histórico
confiável. Edições e exclusões diretas apagam rastros e geram saldos
inconsistentes.

## Decisão

- **Tabelas de movimento/evento** (movimentações de estoque, leite, pesagens,
  eventos de situação e reprodução, execuções de atividade) são
  **somente inserção**. Erro se corrige com um novo lançamento (ajuste ou
  estorno).
- **Saldos e estados atuais** são derivados: views (saldo de estoque,
  montante de leite, última pesagem, doses de sêmen) ou colunas atualizadas
  por gatilho (situação e estado reprodutivo do animal).
- **Cadastros** usam exclusão lógica (`deleted_at`); nada é apagado de
  verdade, nem pelo Master.
- Colunas padrão: `id`, `farm_id`, `created_at`, `created_by`, `updated_at`,
  `updated_by` (preenchidas por gatilho, não pelo cliente).
- Tipos: dinheiro `numeric(12,2)`, quantidade `numeric(12,3)`, data-hora
  `timestamptz`.

## Consequências

- Saldos sempre explicáveis pelo histórico.
- Correções exigem a tela de ajuste (Admin/Master).
