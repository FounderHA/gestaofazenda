#!/usr/bin/env bash
# =============================================================================
# Restaura um backup (data.sql) num banco Supabase que já tem a estrutura
# (migrações aplicadas) e confere se cada tabela ficou com o mesmo número de
# linhas que o backup contém.
#
# Uso: scripts/backup/restaurar.sh <pasta-do-backup> [url-do-banco]
#   url padrão: banco local do Supabase CLI.
#   PSQL="docker exec -i supabase_db_gestao-fazenda psql" para usar o psql do
#   container (quando o computador não tem psql instalado).
# =============================================================================
set -euo pipefail

PASTA="${1:?informe a pasta do backup (com data.sql)}"
DB_URL="${2:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
DADOS="$PASTA/data.sql"
PSQL="${PSQL:-psql}"
[ -f "$DADOS" ] || { echo "Arquivo não encontrado: $DADOS" >&2; exit 1; }

# Tabelas presentes no backup, na forma "schema"."tabela".
mapfile -t TABELAS < <(grep -oE '^COPY "[^"]+"\."[^"]+"' "$DADOS" | sed 's/^COPY //' | sort -u)
[ "${#TABELAS[@]}" -gt 0 ] || { echo "Backup sem dados (nenhum COPY)." >&2; exit 1; }
LISTA=$(IFS=,; echo "${TABELAS[*]}")

echo "Restaurando ${#TABELAS[@]} tabelas…"
# Numa transação só: limpa as tabelas e carrega o backup com os gatilhos
# desligados (replica), para não gerar auditoria nem travar nas regras.
$PSQL "$DB_URL" -v ON_ERROR_STOP=1 --quiet --single-transaction \
  -c "set session_replication_role = replica" \
  -c "truncate $LISTA cascade" \
  -f - < "$DADOS" > /dev/null

# Confere linha a linha: quantas linhas cada COPY tinha × quantas existem agora.
echo "Conferindo…"
FALHAS=0
CONFERIDAS=0
while IFS=$'\t' read -r tabela esperado; do
  real=$($PSQL "$DB_URL" -tAc "select count(*) from $tabela" < /dev/null)
  CONFERIDAS=$((CONFERIDAS + 1))
  if [ "$real" != "$esperado" ]; then
    echo "  DIFERENTE: $tabela (backup $esperado, restaurado $real)"
    FALHAS=$((FALHAS + 1))
  fi
done < <(awk '
  /^COPY "/ { match($0, /"[^"]+"\."[^"]+"/); t = substr($0, RSTART, RLENGTH); n = 0; dentro = 1; next }
  dentro && $0 ~ /^\\\.$/ { print t "\t" n; dentro = 0; next }
  dentro { n++ }
' "$DADOS")

# Segurança: se a leitura do backup falhar, nada seria conferido.
if [ "$CONFERIDAS" -ne "${#TABELAS[@]}" ]; then
  echo "Conferi $CONFERIDAS de ${#TABELAS[@]} tabelas: leitura do backup falhou." >&2
  exit 1
fi
if [ "$FALHAS" -gt 0 ]; then
  echo "Restauração com $FALHAS diferença(s)." >&2
  exit 1
fi
echo "Restauração conferida: as $CONFERIDAS tabelas batem com o backup."
for t in '"auth"."users"' '"public"."farms"' '"public"."farm_members"' '"public"."audit_log"'; do
  printf '  %-26s %s linhas\n' "$t" "$($PSQL "$DB_URL" -tAc "select count(*) from $t")"
done
