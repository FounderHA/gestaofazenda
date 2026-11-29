#!/usr/bin/env bash
# =============================================================================
# Backup incremental das fotos dos animais (Storage "fotos-animais") no B2.
#
# Fotos nunca mudam depois de enviadas, então cada arquivo é copiado uma vez:
#   1. lista os arquivos do Storage (API S3 do Supabase);
#   2. lista o que já está no B2 em fotos/;
#   3. para cada arquivo novo: baixa, criptografa (age) e envia com trava
#      (Object Lock compliance) de 365 dias.
#
# Variáveis: SUPABASE_PROJECT_REF, SUPABASE_S3_ACCESS_KEY_ID,
#   SUPABASE_S3_SECRET_ACCESS_KEY, B2_BUCKET, B2_APPLICATION_KEY_ID,
#   B2_APPLICATION_KEY, AGE_RECIPIENT. Requer: aws, b2, age.
# =============================================================================
set -euo pipefail

PASTA_STORAGE="fotos-animais"
PREFIXO_B2="fotos"
RETENCAO_DIAS=365

if [ -z "${SUPABASE_S3_ACCESS_KEY_ID:-}" ] || [ -z "${SUPABASE_S3_SECRET_ACCESS_KEY:-}" ]; then
  echo "::warning::Backup das fotos pulado: chave S3 do Storage não configurada (SUPABASE_S3_ACCESS_KEY_ID/SECRET)."
  exit 0
fi

# Remove espaços/quebras de linha que possam ter vindo ao colar a chave.
export AWS_ACCESS_KEY_ID="$(printf '%s' "$SUPABASE_S3_ACCESS_KEY_ID" | tr -d '[:space:]')"
export AWS_SECRET_ACCESS_KEY="$(printf '%s' "$SUPABASE_S3_SECRET_ACCESS_KEY" | tr -d '[:space:]')"

# Diagnóstico sem revelar a chave: só tamanho e se parece hexadecimal.
formato() { if printf '%s' "$1" | grep -qE '^[0-9a-f]+$'; then echo "hexadecimal"; else echo "NÃO hexadecimal"; fi; }
echo "Chave S3: ID com ${#AWS_ACCESS_KEY_ID} caracteres ($(formato "$AWS_ACCESS_KEY_ID")); segredo com ${#AWS_SECRET_ACCESS_KEY} caracteres ($(formato "$AWS_SECRET_ACCESS_KEY"))."
export AWS_DEFAULT_REGION="${SUPABASE_S3_REGION:-sa-east-1}"
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
# O Supabase só aceita endereços no estilo "caminho" (<servidor>/<pasta>), não
# o estilo da Amazon (<pasta>.<servidor>) — senão a assinatura não confere.
aws configure set default.s3.addressing_style path

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "Listando fotos no Storage…"
# O Supabase oferece dois endereços para o S3; usa o primeiro que responder.
ENDPOINT=""
for candidato in \
  "https://${SUPABASE_PROJECT_REF}.storage.supabase.co/storage/v1/s3" \
  "https://${SUPABASE_PROJECT_REF}.supabase.co/storage/v1/s3"; do
  if aws s3api list-objects-v2 --endpoint-url "$candidato" --bucket "$PASTA_STORAGE" \
    --query 'Contents[].Key' --output text > "$TMP/storage.txt" 2> "$TMP/erro.txt"; then
    ENDPOINT="$candidato"
    echo "Endereço do Storage: $candidato"
    break
  fi
  echo "Falhou em $candidato: $(tail -1 "$TMP/erro.txt")"
done
if [ -z "$ENDPOINT" ]; then
  echo "Não foi possível listar o Storage (confira a chave S3 e a região ${AWS_DEFAULT_REGION})." >&2
  exit 1
fi
tr '\t' '\n' < "$TMP/storage.txt" | grep -v -E '^(None)?$' | sort -u > "$TMP/storage-lista.txt" || true
TOTAL=$(wc -l < "$TMP/storage-lista.txt" | tr -d ' ')
echo "Fotos (arquivos) no Storage: $TOTAL"

echo "Listando o que já está no B2…"
b2 ls --recursive "b2://${B2_BUCKET}/${PREFIXO_B2}/" 2>/dev/null \
  | sed -n "s#^${PREFIXO_B2}/\(.*\)\.age\$#\1#p" | sort -u > "$TMP/b2-lista.txt" || true
JA=$(wc -l < "$TMP/b2-lista.txt" | tr -d ' ')
echo "Já no backup: $JA"

comm -23 "$TMP/storage-lista.txt" "$TMP/b2-lista.txt" > "$TMP/novos.txt"
NOVOS=$(wc -l < "$TMP/novos.txt" | tr -d ' ')
echo "Novos para copiar: $NOVOS"

ATE=$(( ($(date -u +%s) + RETENCAO_DIAS * 86400) * 1000 ))
ENVIADOS=0
while IFS= read -r chave; do
  [ -z "$chave" ] && continue
  arquivo="$TMP/arquivo"
  aws s3api get-object --endpoint-url "$ENDPOINT" --bucket "$PASTA_STORAGE" --key "$chave" "$arquivo" > /dev/null
  age -r "$AGE_RECIPIENT" -o "$arquivo.age" "$arquivo"
  b2 file upload --no-progress --quiet \
    --file-retention-mode compliance --retain-until "$ATE" \
    "$B2_BUCKET" "$arquivo.age" "${PREFIXO_B2}/${chave}.age" > /dev/null
  rm -f "$arquivo" "$arquivo.age"
  ENVIADOS=$((ENVIADOS + 1))
done < "$TMP/novos.txt"

echo "Backup das fotos concluído: $ENVIADOS arquivo(s) novo(s) enviado(s); total no backup: $((JA + ENVIADOS))."
