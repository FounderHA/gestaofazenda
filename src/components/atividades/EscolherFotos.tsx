import { useEffect, useMemo, useRef } from 'react'
import { Camera, X } from 'lucide-react'
import { MAX_FOTOS } from '@/lib/atividades'

/** Escolhe fotos (câmera ou galeria) antes de salvar, com prévia e opção de tirar. */
export function EscolherFotos({
  arquivos,
  mudar,
  desativado,
}: {
  arquivos: File[]
  mudar: (lista: File[]) => void
  desativado?: boolean
}) {
  const entrada = useRef<HTMLInputElement>(null)
  const previas = useMemo(() => arquivos.map((a) => URL.createObjectURL(a)), [arquivos])
  useEffect(() => () => previas.forEach((u) => URL.revokeObjectURL(u)), [previas])
  const cheio = arquivos.length >= MAX_FOTOS

  return (
    <div className="space-y-2">
      <input
        ref={entrada}
        id="fotos-execucao"
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        disabled={desativado || cheio}
        onChange={(e) => {
          const novas = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'))
          mudar([...arquivos, ...novas].slice(0, MAX_FOTOS))
          e.target.value = ''
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        {previas.map((url, i) => (
          <div key={url} className="relative size-20 overflow-hidden rounded-lg border">
            <img src={url} alt={`Foto escolhida ${i + 1}`} className="size-full object-cover" />
            <button
              type="button"
              disabled={desativado}
              onClick={() => mudar(arquivos.filter((_, j) => j !== i))}
              className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/70 text-white"
              aria-label={`Tirar a foto ${i + 1}`}
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        ))}
        {!cheio && (
          <label
            htmlFor="fotos-execucao"
            className="bg-background hover:bg-muted inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium [&_svg]:size-4"
          >
            <Camera aria-hidden />
            {arquivos.length === 0 ? 'Adicionar fotos (opcional)' : 'Mais fotos'}
          </label>
        )}
      </div>
      <p className="text-muted-foreground text-xs">
        {arquivos.length}/{MAX_FOTOS} fotos
      </p>
    </div>
  )
}
