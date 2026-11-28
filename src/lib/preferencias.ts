export type Tema = 'claro' | 'escuro' | 'sistema'
export type Fonte = 'pequena' | 'normal' | 'grande' | 'extra'

export interface Preferencias {
  tema: Tema
  fonte: Fonte
}

export const PREFERENCIAS_PADRAO: Preferencias = { tema: 'sistema', fonte: 'normal' }

/** Mesma chave lida pelo script inline do index.html. */
export const CHAVE_PREFERENCIAS = 'gf:preferencias'

const TEMAS: Tema[] = ['claro', 'escuro', 'sistema']
const FONTES: Fonte[] = ['pequena', 'normal', 'grande', 'extra']

export function lerPreferencias(): Preferencias {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_PREFERENCIAS) ?? '{}') as Partial<Preferencias>
    return {
      tema: TEMAS.includes(bruto.tema as Tema) ? (bruto.tema as Tema) : PREFERENCIAS_PADRAO.tema,
      fonte: FONTES.includes(bruto.fonte as Fonte) ? (bruto.fonte as Fonte) : PREFERENCIAS_PADRAO.fonte,
    }
  } catch {
    return PREFERENCIAS_PADRAO
  }
}

export function salvarPreferencias(p: Preferencias) {
  try {
    localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(p))
  } catch {
    // Armazenamento indisponível (modo privado etc.): segue só em memória.
  }
}

export function temaEscuroAtivo(tema: Tema): boolean {
  if (tema === 'escuro') return true
  if (tema === 'claro') return false
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches
}

export function aplicarPreferencias(p: Preferencias, raiz: HTMLElement = document.documentElement) {
  raiz.classList.toggle('dark', temaEscuroAtivo(p.tema))
  if (p.fonte === 'normal') delete raiz.dataset.fonte
  else raiz.dataset.fonte = p.fonte
}
