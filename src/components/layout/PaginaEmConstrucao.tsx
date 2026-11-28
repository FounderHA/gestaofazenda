import { Construction } from 'lucide-react'
import { EstadoVazio } from '@/components/ui/estado-vazio'

/** Marcador para as telas que ainda serão desenvolvidas. */
export function PaginaEmConstrucao({ titulo, etapa }: { titulo: string; etapa: string }) {
  return (
    <section>
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{titulo}</h1>
      <div className="mt-6">
        <EstadoVazio icone={Construction} texto={`Em construção — previsto na ${etapa} do roteiro.`} />
      </div>
    </section>
  )
}
