#!/usr/bin/env bash
# =============================================================================
# Sobe o Supabase local tentando de novo se falhar (usado no CI e no backup).
# O servidor de imagens do Supabase às vezes recusa downloads ("Data limit
# exceeded") ou deixa containers pela metade; entre tentativas, desliga tudo
# e espera um pouco mais a cada vez.
# =============================================================================
set -uo pipefail

TENTATIVAS="${TENTATIVAS:-3}"
for i in $(seq 1 "$TENTATIVAS"); do
  echo "Subindo o Supabase local (tentativa $i de $TENTATIVAS)…"
  if npm run --silent db:iniciar; then
    echo "Supabase local no ar."
    exit 0
  fi
  echo "Falhou. Desligando o que subiu pela metade…"
  npx supabase stop --no-backup > /dev/null 2>&1 || true
  if [ "$i" -lt "$TENTATIVAS" ]; then
    espera=$((60 * i))
    echo "Nova tentativa em ${espera}s."
    sleep "$espera"
  fi
done
echo "Não foi possível subir o Supabase local depois de $TENTATIVAS tentativas." >&2
exit 1
