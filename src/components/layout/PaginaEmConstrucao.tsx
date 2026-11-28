import { Construction } from 'lucide-react'

/** Marcador para as telas que ainda serão desenvolvidas. */
export function PaginaEmConstrucao({ titulo, etapa }: { titulo: string; etapa: string }) {
  return (
    <section>
      <h1 className="text-2xl font-semibold">{titulo}</h1>
      <div className="bg-card text-muted-foreground mt-6 flex flex-col items-center gap-3 rounded-lg border border-dashed p-10 text-center">
        <Construction className="size-10" aria-hidden />
        <p>Em construção — previsto na {etapa} do roteiro.</p>
      </div>
    </section>
  )
}
