import type { LucideIcon } from 'lucide-react'

/** Mensagem para listas sem itens. */
export function EstadoVazio({ icone: Icone, texto }: { icone: LucideIcon; texto: string }) {
  return (
    <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center text-sm">
      <Icone className="size-6" aria-hidden />
      {texto}
    </div>
  )
}
