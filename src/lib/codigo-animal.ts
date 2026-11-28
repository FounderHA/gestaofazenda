/**
 * Código do Animal (docs/decisoes/0004): 6 caracteres aleatórios + 1 dígito
 * verificador (Luhn mod 32), alfabeto Crockford Base32 — sem I, L, O, U para
 * não confundir com 1 e 0. Exibido como "7KQ2M9-X".
 * A mesma conta existe no banco (private.animal_code_valid).
 */

export const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const N = ALFABETO.length // 32

function soma(caracteres: string, fatorInicial: 1 | 2): number {
  let fator = fatorInicial
  let total = 0
  for (let i = caracteres.length - 1; i >= 0; i--) {
    const valor = ALFABETO.indexOf(caracteres[i])
    let parcela = fator * valor
    parcela = Math.floor(parcela / N) + (parcela % N)
    total += parcela
    fator = fator === 2 ? 1 : 2
  }
  return total
}

/** Dígito verificador para os 6 primeiros caracteres. */
export function digitoVerificador(base: string): string {
  const resto = soma(base, 2) % N
  return ALFABETO[(N - resto) % N]
}

/**
 * Gera um código novo e aleatório (a unicidade é garantida pelo banco).
 * O Luhn não percebe a troca de "0" com "Z" vizinhos; por isso o gerador
 * descarta códigos com esse par lado a lado — assim qualquer troca de dois
 * caracteres vizinhos num código do sistema é detectada.
 */
export function gerarCodigo(): string {
  for (;;) {
    const valores = crypto.getRandomValues(new Uint8Array(6))
    const base = Array.from(valores, (v) => ALFABETO[v % N]).join('')
    const codigo = base + digitoVerificador(base)
    if (!/0Z|Z0/.test(codigo)) return codigo
  }
}

/** Confere formato e dígito verificador (código sem hífen). */
export function codigoValido(codigo: string): boolean {
  if (!/^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{7}$/.test(codigo)) return false
  return soma(codigo, 1) % N === 0
}

/**
 * Normaliza o que a pessoa digitou: maiúsculas, sem hífen/espaços, e as
 * letras ambíguas do Crockford (O→0, I/L→1).
 */
export function normalizarCodigo(texto: string): string {
  return texto.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
}

/** "7KQ2M9X" → "7KQ2M9-X" */
export function formatarCodigo(codigo: string): string {
  return codigo.length === 7 ? `${codigo.slice(0, 6)}-${codigo[6]}` : codigo
}
