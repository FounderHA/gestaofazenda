import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DIAS_SEMANA, obterDiasOrdenha, salvarDiasOrdenha } from '@/lib/leite'
import { cn } from '@/lib/utils'

/** Dias da semana com ordenha na fazenda (Admin/Master). Usado na estimativa de leite. */
export function DiasOrdenha({ fazendaId, fazendaNome }: { fazendaId: string; fazendaNome: string }) {
  const [salvos, setSalvos] = useState<number[] | null>(null)
  const [dias, setDias] = useState<number[]>([])
  const [estado, setEstado] = useState<'parado' | 'salvando' | 'salvo' | string>('parado')

  useEffect(() => {
    obterDiasOrdenha(fazendaId)
      .then((d) => {
        setSalvos(d)
        setDias(d)
      })
      .catch(() => setEstado('Não foi possível carregar os dias de ordenha.'))
  }, [fazendaId])

  if (salvos === null) return null
  const mudou = dias.join() !== salvos.join()

  return (
    <fieldset className="mt-8">
      <legend className="font-medium">Dias de ordenha</legend>
      <p className="text-muted-foreground mt-1 text-sm">
        Na fazenda {fazendaNome}. A produção estimada de leite conta só estes dias.
      </p>
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {DIAS_SEMANA.map((rotulo, i) => {
          const ativo = dias.includes(i)
          return (
            <button
              key={rotulo}
              type="button"
              role="checkbox"
              aria-checked={ativo}
              aria-label={rotulo}
              onClick={() => {
                setEstado('parado')
                setDias((d) => (ativo ? d.filter((x) => x !== i) : [...d, i].sort()))
              }}
              className={cn(
                'focus-visible:ring-ring h-11 rounded-md border text-sm font-medium outline-none focus-visible:ring-2',
                ativo ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted',
              )}
            >
              {rotulo}
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Button
          variant="outline"
          disabled={!mudou || estado === 'salvando'}
          onClick={async () => {
            setEstado('salvando')
            try {
              await salvarDiasOrdenha(fazendaId, dias)
              setSalvos([...dias].sort())
              setEstado('salvo')
            } catch (e) {
              setEstado(e instanceof Error ? e.message : 'Não foi possível salvar.')
            }
          }}
        >
          {estado === 'salvando' ? 'Salvando…' : 'Salvar dias'}
        </Button>
        {estado === 'salvo' && (
          <span className="text-sucesso inline-flex items-center gap-1 text-sm font-medium">
            <Check className="size-4" aria-hidden />
            Salvo
          </span>
        )}
        {!['parado', 'salvando', 'salvo'].includes(estado) && (
          <span role="alert" className="text-alerta text-sm">
            {estado}
          </span>
        )}
      </div>
    </fieldset>
  )
}
