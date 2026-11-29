import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, ImageOff, LoaderCircle, Star, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { definirPrincipal, enviarFoto, listarFotos, removerFoto, type Foto } from '@/lib/fotos'
import { dataHoraBR } from '@/lib/auditoria'
import { cn } from '@/lib/utils'

/** Galeria do animal: enviar (câmera ou galeria), ver, escolher principal, remover. */
export function FotosAnimal({
  animalId,
  fazendaId,
  podeEditar,
  aoMudarPrincipal,
}: {
  animalId: string
  fazendaId: string
  podeEditar: boolean
  aoMudarPrincipal?: (foto: Foto | null) => void
}) {
  const [fotos, setFotos] = useState<Foto[] | null>(null)
  const [aberta, setAberta] = useState<Foto | null>(null)
  const [enviando, setEnviando] = useState(0)
  const [erro, setErro] = useState<string | null>(null)
  const entrada = useRef<HTMLInputElement>(null)

  // Muda para recarregar a galeria (depois de enviar, remover ou trocar a principal).
  const [versao, setVersao] = useState(0)
  const carregar = useCallback(() => setVersao((v) => v + 1), [])

  useEffect(() => {
    let ativo = true
    listarFotos(animalId)
      .then((lista) => {
        if (!ativo) return
        setFotos(lista)
        aoMudarPrincipal?.(lista.find((f) => f.principal) ?? null)
      })
      .catch(() => {
        if (!ativo) return
        setErro('Não foi possível carregar as fotos.')
        setFotos([])
      })
    return () => {
      ativo = false
    }
  }, [animalId, aoMudarPrincipal, versao])

  async function aoEscolher(arquivos: FileList | null) {
    if (!arquivos || arquivos.length === 0) return
    setErro(null)
    const lista = Array.from(arquivos)
    setEnviando(lista.length)
    for (const arquivo of lista) {
      try {
        await enviarFoto(fazendaId, animalId, arquivo)
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Não foi possível enviar a foto.')
      }
      setEnviando((n) => n - 1)
    }
    if (entrada.current) entrada.current.value = ''
    carregar()
  }

  async function executar(acao: () => Promise<void>) {
    setErro(null)
    try {
      await acao()
      setAberta(null)
      carregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Algo deu errado.')
    }
  }

  return (
    <div>
      {podeEditar && (
        <div className="mb-3">
          <input
            ref={entrada}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            id={`fotos-${animalId}`}
            onChange={(e) => void aoEscolher(e.target.files)}
          />
          <label
            htmlFor={`fotos-${animalId}`}
            className="bg-background hover:bg-muted inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium [&_svg]:size-4"
          >
            {enviando > 0 ? <LoaderCircle className="animate-spin" aria-hidden /> : <Camera aria-hidden />}
            {enviando > 0 ? `Enviando ${enviando === 1 ? '1 foto' : `${enviando} fotos`}…` : 'Adicionar foto'}
          </label>
        </div>
      )}

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mb-3 rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}

      {fotos === null && <p className="text-muted-foreground text-sm">Carregando…</p>}
      {fotos?.length === 0 && (
        <div className="text-muted-foreground flex items-center gap-2 rounded-xl border border-dashed px-4 py-6 text-sm">
          <ImageOff className="size-5" aria-hidden />
          Nenhuma foto ainda.
        </div>
      )}
      {fotos && fotos.length > 0 && (
        <>
          {podeEditar && fotos.length > 1 && (
            <p className="text-muted-foreground mb-2 text-sm">
              Toque numa foto para escolher qual é a <strong className="text-foreground">principal</strong> (a
              que aparece na lista e no topo da ficha).
            </p>
          )}
          <ul className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-4">
            {fotos.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => setAberta(f)}
                  className={cn(
                    'focus-visible:ring-ring relative block aspect-square w-full overflow-hidden rounded-lg border outline-none focus-visible:ring-2',
                    f.principal && 'border-primary border-2',
                  )}
                  aria-label={`Ver foto adicionada em ${dataHoraBR(f.adicionadaEm)}${f.principal ? ' (principal)' : ''}`}
                >
                  <img src={f.miniatura} alt="" loading="lazy" className="size-full object-cover" />
                  {f.principal && (
                    <span className="bg-primary text-primary-foreground absolute top-1 left-1 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[0.65rem] font-semibold">
                      <Star className="size-3" aria-hidden />
                      Principal
                    </span>
                  )}
                </button>
                <p className="text-muted-foreground mt-1 text-center text-xs tabular-nums">
                  {dataHoraBR(f.adicionadaEm)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}

      {aberta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto"
          className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4"
          onClick={() => setAberta(null)}
        >
          <div
            className="flex items-center justify-between gap-2 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-sm">
              Adicionada em {dataHoraBR(aberta.adicionadaEm)}
              {aberta.principal && ' · principal'}
            </span>
            <div className="flex gap-2">
              {podeEditar && !aberta.principal && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-foreground"
                  onClick={() => void executar(() => definirPrincipal(aberta.id))}
                >
                  <Star aria-hidden />
                  Tornar principal
                </Button>
              )}
              {podeEditar && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    if (confirm('Remover esta foto? Ela some do app, mas continua guardada no histórico.')) {
                      void executar(() => removerFoto(aberta.id))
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
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center pt-4">
            <img
              src={aberta.url}
              alt="Foto do animal"
              className="max-h-full max-w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </div>
  )
}
