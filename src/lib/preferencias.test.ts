import { describe, expect, it } from 'vitest'
import {
  aplicarPreferencias,
  CHAVE_PREFERENCIAS,
  lerPreferencias,
  PREFERENCIAS_PADRAO,
  salvarPreferencias,
} from './preferencias'

describe('preferências', () => {
  it('usa o padrão quando não há nada salvo', () => {
    expect(lerPreferencias()).toEqual(PREFERENCIAS_PADRAO)
  })

  it('salva e lê de volta', () => {
    salvarPreferencias({ tema: 'escuro', fonte: 'grande' })
    expect(lerPreferencias()).toEqual({ tema: 'escuro', fonte: 'grande' })
  })

  it('ignora valores inválidos ou JSON corrompido', () => {
    localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify({ tema: 'roxo', fonte: 'gigante' }))
    expect(lerPreferencias()).toEqual(PREFERENCIAS_PADRAO)
    localStorage.setItem(CHAVE_PREFERENCIAS, '{quebrado')
    expect(lerPreferencias()).toEqual(PREFERENCIAS_PADRAO)
  })

  it('aplica tema escuro e tamanho da fonte no <html>', () => {
    const html = document.documentElement
    aplicarPreferencias({ tema: 'escuro', fonte: 'extra' })
    expect(html).toHaveClass('dark')
    expect(html.dataset.fonte).toBe('extra')

    aplicarPreferencias({ tema: 'claro', fonte: 'normal' })
    expect(html).not.toHaveClass('dark')
    expect(html.dataset.fonte).toBeUndefined()
  })
})
