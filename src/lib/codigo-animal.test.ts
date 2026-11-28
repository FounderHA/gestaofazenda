import { describe, expect, it } from 'vitest'
import {
  ALFABETO,
  codigoValido,
  digitoVerificador,
  formatarCodigo,
  gerarCodigo,
  normalizarCodigo,
} from '@/lib/codigo-animal'

describe('Código do Animal', () => {
  it('gera códigos de 7 caracteres válidos, sem letras confusas', () => {
    for (let i = 0; i < 500; i++) {
      const c = gerarCodigo()
      expect(c).toMatch(/^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{7}$/)
      expect(codigoValido(c)).toBe(true)
    }
  })

  it('detecta qualquer troca de um caractere', () => {
    const c = gerarCodigo()
    for (let pos = 0; pos < 7; pos++) {
      for (const letra of ALFABETO) {
        if (letra === c[pos]) continue
        expect(codigoValido(c.slice(0, pos) + letra + c.slice(pos + 1))).toBe(false)
      }
    }
  })

  it('detecta a troca de dois caracteres vizinhos nos códigos gerados', () => {
    for (let i = 0; i < 2000; i++) {
      const c = gerarCodigo()
      for (let pos = 0; pos < 6; pos++) {
        if (c[pos] === c[pos + 1]) continue
        const trocado = c.slice(0, pos) + c[pos + 1] + c[pos] + c.slice(pos + 2)
        expect(codigoValido(trocado)).toBe(false)
      }
    }
  })

  it('confere com valores fixos (os mesmos usados nos testes do banco)', () => {
    for (const c of ['DFGDYFF', 'PQ6RF3F', 'ZWTQHN3', 'DXPQ1AY']) expect(codigoValido(c)).toBe(true)
    expect(digitoVerificador('DFGDYF')).toBe('F')
    expect(codigoValido('DFGDYFA')).toBe(false)
  })

  it('normaliza o que foi digitado e formata para exibir', () => {
    expect(normalizarCodigo(' dfgdyf-f ')).toBe('DFGDYFF')
    expect(normalizarCodigo('o1l-i')).toBe('0111')
    expect(formatarCodigo('DFGDYFF')).toBe('DFGDYF-F')
  })
})

describe('limitação conhecida do Luhn', () => {
  it('a troca de "0" com "Z" vizinhos não é detectada — por isso o gerador evita esse par', () => {
    const base = '0Z1234'
    const codigo = base + digitoVerificador(base)
    expect(codigoValido('Z01234' + codigo[6])).toBe(true)
    for (let i = 0; i < 2000; i++) expect(gerarCodigo()).not.toMatch(/0Z|Z0/)
  })
})
