import { registerSW } from 'virtual:pwa-register'
import { VERSAO_APP } from '@/lib/versao'

/**
 * Mantém o app instalado sempre na versão mais nova.
 *
 * Duas camadas:
 * 1. Service worker (padrão do PWA): procura versão nova e recarrega sozinho.
 * 2. Conferência direta da versão: pergunta ao servidor (versao.json, nunca
 *    guardado em cache) qual é a versão publicada. Se for diferente da que está
 *    rodando, limpa o que o app guardou e recarrega. Necessária porque o Safari
 *    do iPhone, no app instalado, atualiza o service worker de forma pouco
 *    confiável e continua mostrando a versão antiga.
 *
 * Confere ao abrir, ao voltar para a tela e a cada 30 minutos.
 */
const INTERVALO = 30 * 60 * 1000
const CHAVE_TENTATIVA = 'gf:atualizando-para'

async function versaoPublicada(): Promise<string | null> {
  try {
    const resposta = await fetch(`/versao.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!resposta.ok) return null
    const dados = (await resposta.json()) as { versao?: string }
    return dados.versao ?? null
  } catch {
    return null // sem internet: fica na versão atual
  }
}

async function forcarAtualizacao(alvo: string) {
  // Evita recarregar em looping se o servidor ainda estiver publicando.
  try {
    if (sessionStorage.getItem(CHAVE_TENTATIVA) === alvo) return
    sessionStorage.setItem(CHAVE_TENTATIVA, alvo)
  } catch {
    // sem sessionStorage: segue mesmo assim
  }
  try {
    const registros = (await navigator.serviceWorker?.getRegistrations()) ?? []
    await Promise.all(registros.map((r) => r.unregister()))
    const nomes = (await caches?.keys()) ?? []
    await Promise.all(nomes.map((n) => caches.delete(n)))
  } catch {
    // se não der para limpar, o recarregamento abaixo ainda ajuda
  }
  location.reload()
}

async function conferirVersao() {
  if (!navigator.onLine) return
  const publicada = await versaoPublicada()
  if (publicada && publicada !== VERSAO_APP) await forcarAtualizacao(publicada)
}

export function manterAtualizado() {
  if (!import.meta.env.PROD) return

  registerSW({
    immediate: true,
    onRegisteredSW(_url, registro) {
      if (!registro) return
      const verificar = () => {
        if (navigator.onLine) void registro.update().catch(() => undefined)
      }
      setInterval(verificar, INTERVALO)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') verificar()
      })
    },
  })

  void conferirVersao()
  setInterval(() => void conferirVersao(), INTERVALO)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void conferirVersao()
  })
  // iPhone: ao voltar do segundo plano, às vezes só dispara "pageshow".
  window.addEventListener('pageshow', () => void conferirVersao())
}
