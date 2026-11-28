import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { NAVEGACAO } from '@/app/navegacao'

/** Tela "Mais" do celular: itens que não cabem na barra inferior. */
export function Mais() {
  const itens = NAVEGACAO.filter((i) => !i.barraInferior)
  return (
    <section>
      <h1 className="text-2xl font-semibold">Mais</h1>
      <ul className="bg-card mt-6 divide-y rounded-lg border">
        {itens.map(({ caminho, rotulo, icone: Icone }) => (
          <li key={caminho}>
            <Link to={caminho} className="hover:bg-muted flex min-h-14 items-center gap-3 px-4">
              <Icone className="text-muted-foreground size-5" aria-hidden />
              <span className="flex-1 font-medium">{rotulo}</span>
              <ChevronRight className="text-muted-foreground size-5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
