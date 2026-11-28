import { registerSW } from 'virtual:pwa-register'

/**
 * Mantém o app instalado sempre na versão mais nova.
 * - Procura versão nova ao abrir, ao voltar para a tela e a cada 30 minutos.
 * - Em "autoUpdate", quando a versão nova assume, a página recarrega sozinha.
 */
const INTERVALO = 30 * 60 * 1000

export function manterAtualizado() {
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
}
