import { useEffect, useState } from 'react'
import { Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { removerFotoAtividade, type FotoRegistro } from '@/lib/atividades'

/** Miniaturas das fotos de uma execução; toque abre a foto grande. */
export function FotosRegistro({
  fotos,
  podeRemover,
  aoRemover,
}: {
  fotos: FotoRegistro[]
  podeRemover: boolean
  aoRemover: () => void
}) {
  const [aberta, setAberta] = useState<FotoRegistro | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  // Esc fecha a foto aberta.
  useEffect(() => {
    if (!aberta) return
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && setAberta(null)
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aberta])

  if (fotos.length === 0) return null

  return (
    <>
      <ul className="mt-2 flex flex-wrap gap-2">
        {fotos.map((f, i) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => setAberta(f)}
              className="focus-visible:ring-ring block size-20 overflow-hidden rounded-lg border outline-none focus-visible:ring-2"
              aria-label={`Ver foto ${i + 1} de ${fotos.length}`}
            >
              <img src={f.miniatura} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          </li>
        ))}
      </ul>

      {aberta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto da execução"
          className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4"
          onClick={() => setAberta(null)}
        >
          <div
            className="flex items-center justify-end gap-2 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            {erro && <span className="mr-auto text-sm">{erro}</span>}
            {podeRemover && (
              <Button
                size="sm"
                variant="destructive"
                onClick={async () => {
                  if (!confirm('Remover esta foto? Ela some do app, mas continua guardada no histórico.'))
                    return
                  try {
                    await removerFotoAtividade(aberta.id)
                    setAberta(null)
                    aoRemover()
                  } catch (e) {
                    setErro(e instanceof Error ? e.message : 'Algo deu errado.')
                  }
                }}
              >
                <Trash2 aria-hidden />
                Remover
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              className="text-white hover:bg-white/15"
              aria-label="Fechar"
              onClick={() => setAberta(null)}
            >
              <X aria-hidden />
            </Button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center pt-4">
            <img
              src={aberta.url}
              alt="Foto da execução"
              className="max-h-full max-w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </>
  )
}
