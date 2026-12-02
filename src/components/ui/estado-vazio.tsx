import type { LucideIcon } from 'lucide-react'

/** Mensagem para listas sem itens. */
export function EstadoVazio({ icone: Icone, texto }: { icone: LucideIcon; texto: string }) {
  return (
    <div className="text-muted-foreground border-foreground/20 flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center">
      <Icone className="size-9" strokeWidth={1.5} aria-hidden />
      {texto}
    </div>
  )
}
