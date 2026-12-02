import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarClock, ChevronRight, PackageX, User, X } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Pilula } from '@/components/ui/pilula'
import {
  NOME_PRIORIDADE,
  NOME_STATUS,
  TOM_PRIORIDADE,
  TOM_STATUS,
  ABERTAS,
  textoPrazo,
  type Atividade,
} from '@/lib/atividades'
import { formatarCodigo } from '@/lib/codigo-animal'
import { textoQuantidade, type Material } from '@/lib/materiais'
import { cn } from '@/lib/utils'

export function CartaoAtividade({
  atividade: a,
  materiaisFaltando = [],
  className,
}: {
  atividade: Atividade
  /** Materiais que ainda faltam comprar para esta atividade. */
  materiaisFaltando?: Material[]
  className?: string
}) {
  const [verFaltas, setVerFaltas] = useState(false)
  const aberta = ABERTAS.includes(a.status)
  const prazo = a.prazo && aberta ? textoPrazo(a.prazo) : null
  const faltam = aberta ? materiaisFaltando.length : 0

  return (
    // O link cobre o cartão todo; o selo "Falta material" fica por cima dele.
    <div
      className={cn(
        'bg-card hover:bg-muted relative flex items-center gap-3 rounded-xl border px-3 py-3 transition-colors',
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <Link
          to={`/atividades/${a.id}`}
          className="block truncate font-semibold after:absolute after:inset-0 after:rounded-xl"
        >
          {a.titulo}
        </Link>
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          <Pilula tom={TOM_STATUS[a.status]}>{NOME_STATUS[a.status]}</Pilula>
          {aberta && a.prioridade !== 'media' && (
            <Pilula tom={TOM_PRIORIDADE[a.prioridade]}>{NOME_PRIORIDADE[a.prioridade]}</Pilula>
          )}
          {faltam > 0 && (
            <button
              type="button"
              onClick={() => setVerFaltas(true)}
              className="relative z-10 -my-1.5 rounded-full py-1.5 focus-visible:outline-2"
            >
              <Pilula tom="alerta" className="hover:ring-alerta/40 hover:ring-2">
                <PackageX className="size-3.5" aria-hidden />
                Falta material{faltam > 1 ? ` (${faltam})` : ''}
              </Pilula>
            </button>
          )}
        </span>
        <span className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm">
          {prazo && (
            <span
              className={cn('inline-flex items-center gap-1', prazo.atrasada && 'text-alerta font-medium')}
            >
              <CalendarClock className="size-3.5" aria-hidden />
              {prazo.texto}
            </span>
          )}
          {a.responsavel && (
            <span className="inline-flex items-center gap-1">
              <User className="size-3.5" aria-hidden />
              {a.responsavel.nome}
            </span>
          )}
          {a.animal && (
            <span>
              Animal {formatarCodigo(a.animal.codigo)}
              {a.animal.nome ? ` — ${a.animal.nome}` : ''}
            </span>
          )}
        </span>
      </span>
      <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden />

      {verFaltas && (
        <JanelaFaltas atividade={a} materiais={materiaisFaltando} fechar={() => setVerFaltas(false)} />
      )}
    </div>
  )
}

/** Pop-up com a lista do que falta comprar para a atividade. */
function JanelaFaltas({
  atividade,
  materiais,
  fechar,
}: {
  atividade: Atividade
  materiais: Material[]
  fechar: () => void
}) {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [fechar])

  // Fora do cartão, para o clique no pop-up não abrir a atividade.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
      onClick={fechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-faltas"
        className="bg-card w-full max-w-md rounded-2xl border p-4 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="titulo-faltas" className="flex items-center gap-2 text-lg font-semibold">
              <PackageX className="text-alerta size-5" aria-hidden />
              Falta material
            </h2>
            <p className="text-muted-foreground text-sm">Atividade: {atividade.titulo}</p>
          </div>
          <Button size="icon" variant="ghost" aria-label="Fechar" autoFocus onClick={fechar}>
            <X aria-hidden />
          </Button>
        </div>
        <ul className="mt-3 max-h-[50vh] divide-y overflow-y-auto rounded-xl border">
          {materiais.map((m) => {
            const naoBasta = m.saldo !== null && m.saldo < m.quantidade
            return (
              <li key={m.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="min-w-0">
                  <span className="block font-medium">{m.nome}</span>
                  {m.saldo !== null && (
                    <span
                      className={cn(
                        'block text-sm',
                        naoBasta ? 'text-alerta font-medium' : 'text-muted-foreground',
                      )}
                    >
                      No estoque: {textoQuantidade({ quantidade: m.saldo, unidade: m.unidade })}
                    </span>
                  )}
                </span>
                <span className="bg-atencao-suave text-atencao shrink-0 rounded-lg px-2.5 py-1 font-semibold tabular-nums">
                  {textoQuantidade(m)}
                </span>
              </li>
            )
          })}
        </ul>
        <Link
          to={`/atividades/${atividade.id}`}
          className="hover:bg-muted mt-4 flex h-10 w-full items-center justify-center gap-1 rounded-md border text-sm font-medium"
        >
          Abrir atividade
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>,
    document.body,
  )
}
