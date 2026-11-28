# 0007 — Backup próprio diário no Backblaze B2

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

O Supabase Free não tem backup automático e pausa projetos inativos.

## Decisão

- GitHub Actions agendado (diário):
  - `pg_dump` do banco de produção;
  - cópia incremental das fotos do Storage;
  - criptografia (age/gpg) e envio ao Backblaze B2 (10 GB grátis);
  - consulta leve ao banco, evitando a pausa por inatividade.
- Retenção: diários por 30 dias, semanais por 3 meses, mensais por 1 ano.
- Alerta (e-mail do GitHub) se o job falhar.
- **Teste de restauração** documentado e repetido periodicamente.
- **Nenhum dado real entra em produção antes do backup estar funcionando e
  testado.**

## Consequências

- Independência do plano Free; migração para outro Postgres a qualquer
  momento.
- Chaves de criptografia e do B2 em GitHub Secrets; a chave de restauração
  também guardada fora do GitHub.
