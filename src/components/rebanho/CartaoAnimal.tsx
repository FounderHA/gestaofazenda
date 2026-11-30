import { ChevronRight, Mars, Venus } from 'lucide-react'
import { Link } from 'react-router'
import { Pilula } from '@/components/ui/pilula'
import { formatarCodigo } from '@/lib/codigo-animal'
import { idade, NOME_ESTADO, NOME_SITUACAO, rotuloAnimal, type Animal } from '@/lib/rebanho'

const TOM_ESTADO = { prenha: 'sucesso', inseminada: 'atencao', vazia: 'alerta' } as const

/** Linha da lista do rebanho. Com foto, a miniatura ocupa o lugar do código (que vai para a linha de baixo). */
export function CartaoAnimal({ animal: a, foto }: { animal: Animal; foto?: string }) {
  const IconeSexo = a.sexo === 'femea' ? Venus : Mars
  const detalhes = [
    foto ? formatarCodigo(a.codigo) : null,
    a.raca?.nome,
    idade(a.nascimento),
    a.proprietario?.nome,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Link
      to={`/rebanho/${a.id}`}
      className="bg-card hover:bg-muted flex min-h-18 items-center gap-3 rounded-xl border px-3 py-3 transition-colors"
    >
      {foto ? (
        <img src={foto} alt="" loading="lazy" className="size-14 shrink-0 rounded-lg border object-cover" />
      ) : (
        <span className="bg-muted flex shrink-0 flex-col items-center rounded-lg px-2 py-1.5">
          <span className="font-mono text-sm font-bold tracking-wide">{formatarCodigo(a.codigo)}</span>
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <IconeSexo
            className="text-muted-foreground size-4 shrink-0"
            aria-label={a.sexo === 'femea' ? 'Fêmea' : 'Macho'}
          />
          <span className="truncate font-semibold">{rotuloAnimal(a)}</span>
          {a.nome && a.marcacao && (
            <span className="text-muted-foreground hidden shrink-0 text-sm sm:inline">Nº {a.marcacao}</span>
          )}
        </span>
        {(detalhes || a.matriz) && (
          <span className="text-muted-foreground block truncate text-sm">
            {a.matriz && <span className="text-primary font-semibold">Matriz{detalhes ? ' · ' : ''}</span>}
            {detalhes}
          </span>
        )}
      </span>
      {a.situacao !== 'na_fazenda' ? (
        <Pilula>{NOME_SITUACAO[a.situacao]}</Pilula>
      ) : (
        a.estado && <Pilula tom={TOM_ESTADO[a.estado]}>{NOME_ESTADO[a.estado]}</Pilula>
      )}
      <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden />
    </Link>
  )
}
