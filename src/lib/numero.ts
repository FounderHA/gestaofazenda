/**
 * Lê um número digitado no padrão brasileiro.
 *   "1.250,5" → 1250.5   "1.000" → 1000   "12.500" → 12500
 *   "2,65" → 2.65        "2.65" → 2.65    "0.500" → 0.5
 * Sem vírgula, o ponto é milhar quando separa grupos de exatamente 3 dígitos
 * (e o número não começa com "0."); senão é a vírgula decimal.
 * Vazio → null; texto inválido → NaN.
 */
export function lerNumeroBR(valor: string | undefined | null): number | null {
  const t = (valor ?? '').trim().replace(/\s/g, '')
  if (t === '') return null
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'))
  if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''))
  return Number(t)
}
