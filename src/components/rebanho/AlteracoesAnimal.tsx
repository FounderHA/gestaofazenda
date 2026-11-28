import { useState } from 'react'
import { History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { dataHoraBR, listarAlteracoes, type Alteracao } from '@/lib/auditoria'
import type { Animal } from '@/lib/rebanho'

/** Quem mudou o quê na ficha (log de auditoria). Carrega só quando pedido. */
export function AlteracoesAnimal({
  animalId,
  fazendaId,
  rebanho,
}: {
  animalId: string
  fazendaId: string
  rebanho: Animal[]
}) {
  const [lista, setLista] = useState<Alteracao[] | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState(false)

  async function mostrar() {
    setCarregando(true)
    setErro(false)
    try {
      // Alterações sem nenhum campo visível (ex.: só colunas técnicas) não aparecem.
      const todas = await listarAlteracoes(animalId, fazendaId, rebanho)
      setLista(todas.filter((a) => a.tipo === 'cadastro' || a.mudancas.length > 0))
    } catch {
      setErro(true)
    } finally {
      setCarregando(false)
    }
  }

  if (lista === null) {
    return (
      <div>
        <Button variant="outline" size="sm" className="h-10" onClick={mostrar} disabled={carregando}>
          <History aria-hidden />
          {carregando ? 'Carregando…' : 'Mostrar alterações'}
        </Button>
        {erro && (
          <p role="alert" className="text-alerta mt-2 text-sm">
            Não foi possível carregar as alterações.
          </p>
        )}
      </div>
    )
  }

  if (lista.length === 0)
    return <p className="text-muted-foreground text-sm">Nenhuma alteração registrada.</p>

  return (
    <ul className="space-y-2">
      {lista.map((a) => (
        <li key={a.id} className="bg-card rounded-xl border p-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="font-semibold">{a.tipo === 'cadastro' ? 'Cadastro do animal' : 'Alteração'}</p>
            <p className="text-muted-foreground tabular-nums">{dataHoraBR(a.quando)}</p>
          </div>
          {a.mudancas.length > 0 && (
            <ul className="mt-1 space-y-0.5">
              {a.mudancas.map((m) => (
                <li key={m.campo}>
                  <span className="text-muted-foreground">{m.campo}:</span> {m.antes} →{' '}
                  <strong>{m.depois}</strong>
                </li>
              ))}
            </ul>
          )}
          <p className="text-muted-foreground mt-1 text-xs">{a.autor ? `por ${a.autor}` : 'pelo sistema'}</p>
        </li>
      ))}
    </ul>
  )
}
