# 0005 — Log em duas camadas, imutável

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

Toda movimentação no app precisa ser registrada. Os logs de autenticação do
Supabase Free têm retenção curta.

## Decisão

1. **`audit_log`:** gatilho genérico `AFTER INSERT/UPDATE/DELETE` em todas as
   tabelas de dados. Guarda tabela, ID do registro, `farm_id`, operação,
   `old`/`new` (jsonb), usuário (`auth.uid()`) e data/hora. Pega também
   alterações feitas pelo painel do Supabase.
2. **`app_events`:** eventos que não são alteração de dados (login, logout,
   falha de login, sincronização, cancelamento com motivo), gravados pelo
   app via função RPC `log_app_event` (só usuário logado). Falhas de login
   usam `log_failed_login`, aberta a anônimos, com limite de 5 por e-mail e
   30 no total por minuto (acima disso, não grava).

- Ambas **imutáveis**: sem políticas de UPDATE/DELETE para ninguém.
- Leitura: Admin (sua fazenda) e Master (todas). Operador não lê.
- Retenção: indefinida (volume pequeno).

## Consequências

- Rastreabilidade completa, inclusive do Master.
- A ficha do animal e da atividade mostra o histórico de alterações a partir
  do `audit_log`.
