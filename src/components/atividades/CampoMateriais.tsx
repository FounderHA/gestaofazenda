import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import type { Item, OpcaoLista } from '@/lib/estoque'
import type { LinhaMaterial } from '@/lib/materiais'

/**
 * Materiais necessários para executar a atividade: item do estoque ou texto
 * livre, sempre com a quantidade.
 */
export function CampoMateriais({
  linhas,
  mudar,
  itens,
  unidades,
  legenda = 'Materiais necessários (opcional)',
}: {
  linhas: LinhaMaterial[]
  mudar: (linhas: LinhaMaterial[]) => void
  itens: Item[]
  unidades: OpcaoLista[]
  legenda?: string
}) {
  const alterar = (i: number, campos: Partial<LinhaMaterial>) =>
    mudar(linhas.map((l, j) => (j === i ? { ...l, ...campos } : l)))

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legenda}</legend>
      {linhas.map((l, i) => {
        const item = itens.find((x) => x.id === l.itemId)
        const n = i + 1
        return (
          <div key={l.id ?? `nova-${i}`} className="bg-card space-y-2 rounded-md border p-3">
            <div className="flex gap-2">
              <Select
                aria-label={`Material ${n}`}
                value={l.itemId}
                onChange={(e) => alterar(i, { itemId: e.target.value, descricao: '', unidadeId: '' })}
                className="min-w-0 flex-1"
              >
                <option value="">Escrever outro material…</option>
                {itens.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nome} ({x.unidade.sigla})
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-12 shrink-0"
                aria-label={`Remover material ${n}`}
                onClick={() => mudar(linhas.filter((_, j) => j !== i))}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
            {!l.itemId && (
              <Input
                aria-label={`Nome do material ${n}`}
                placeholder="Ex.: grampos para cerca"
                maxLength={120}
                value={l.descricao}
                onChange={(e) => alterar(i, { descricao: e.target.value })}
              />
            )}
            <div className="flex items-center gap-2">
              <Input
                aria-label={`Quantidade do material ${n}`}
                placeholder="Quantidade"
                inputMode="decimal"
                value={l.quantidade}
                onChange={(e) => alterar(i, { quantidade: e.target.value })}
                className="w-36"
              />
              {item ? (
                <span className="text-muted-foreground text-sm">{item.unidade.nome}</span>
              ) : (
                <Select
                  aria-label={`Unidade do material ${n}`}
                  value={l.unidadeId}
                  onChange={(e) => alterar(i, { unidadeId: e.target.value })}
                  className="min-w-0 flex-1"
                >
                  <option value="">Sem unidade</option>
                  {unidades.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nome}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          </div>
        )
      })}
      <Button
        type="button"
        variant="outline"
        className="h-10"
        onClick={() => mudar([...linhas, { itemId: '', descricao: '', unidadeId: '', quantidade: '' }])}
      >
        <Plus aria-hidden />
        Adicionar material
      </Button>
    </fieldset>
  )
}
