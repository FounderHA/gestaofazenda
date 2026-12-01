import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { lerNumero, quantidadeBR, type Item, type OpcaoLista } from '@/lib/estoque'
import { LINHA_VAZIA, validarLinhas, type LinhaMaterial } from '@/lib/materiais'

/**
 * Materiais necessários para executar a atividade. Em cima, o quadro para
 * incluir um material (item do estoque ou texto livre, com a quantidade);
 * embaixo, a lista do que já foi incluído.
 */
export function CampoMateriais({
  linhas,
  mudar,
  rascunho,
  mudarRascunho,
  itens,
  unidades,
  legenda = 'Materiais necessários',
}: {
  linhas: LinhaMaterial[]
  mudar: (linhas: LinhaMaterial[]) => void
  /** O material sendo digitado (o formulário de cima). */
  rascunho: LinhaMaterial
  mudarRascunho: (linha: LinhaMaterial) => void
  itens: Item[]
  unidades: OpcaoLista[]
  legenda?: string
}) {
  const [aviso, setAviso] = useState<string | null>(null)
  const item = itens.find((x) => x.id === rascunho.itemId)
  const alterar = (campos: Partial<LinhaMaterial>) => {
    setAviso(null)
    mudarRascunho({ ...rascunho, ...campos })
  }

  function adicionar() {
    const problema = validarLinhas([rascunho])
    if (problema) {
      setAviso(problema)
      return
    }
    mudar([...linhas, rascunho])
    mudarRascunho(LINHA_VAZIA)
  }

  function nome(l: LinhaMaterial) {
    return itens.find((x) => x.id === l.itemId)?.nome ?? (l.descricao.trim() || 'Material')
  }

  function quantidade(l: LinhaMaterial) {
    const unidade = l.itemId
      ? itens.find((x) => x.id === l.itemId)?.unidade.sigla
      : unidades.find((u) => u.id === l.unidadeId)?.nome
    const q = lerNumero(l.quantidade)
    const numero = q === null ? l.quantidade : quantidadeBR(q)
    return unidade ? `${numero} ${unidade}` : numero
  }

  return (
    <div className="space-y-4">
      <fieldset className="border-primary/40 bg-primary/5 space-y-2 rounded-xl border-2 border-dashed p-3">
        <legend className="flex items-center gap-1 px-1 text-sm font-semibold">
          <Plus aria-hidden className="size-4" />
          Adicionar material
        </legend>
        <Select
          aria-label="Material"
          value={rascunho.itemId}
          onChange={(e) => alterar({ itemId: e.target.value, descricao: '', unidadeId: '' })}
        >
          <option value="">Escrever outro material…</option>
          {itens.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nome} ({x.unidade.sigla})
            </option>
          ))}
        </Select>
        {!rascunho.itemId && (
          <Input
            aria-label="Nome do material"
            placeholder="Ex.: grampos para cerca"
            maxLength={120}
            value={rascunho.descricao}
            onChange={(e) => alterar({ descricao: e.target.value })}
          />
        )}
        <div className="flex items-center gap-2">
          <Input
            aria-label="Quantidade"
            placeholder="Quantidade"
            inputMode="decimal"
            value={rascunho.quantidade}
            onChange={(e) => alterar({ quantidade: e.target.value })}
            className="w-32"
          />
          {item ? (
            <span className="text-muted-foreground text-sm">{item.unidade.nome}</span>
          ) : (
            <Select
              aria-label="Unidade"
              value={rascunho.unidadeId}
              onChange={(e) => alterar({ unidadeId: e.target.value })}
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
        {aviso && (
          <p role="alert" className="text-alerta text-sm font-medium">
            {aviso}
          </p>
        )}
        <Button type="button" variant="outline" className="h-10 w-full" onClick={adicionar}>
          <Plus aria-hidden />
          Adicionar à lista
        </Button>
      </fieldset>

      <div>
        <p className="mb-2 text-sm font-medium">
          {legenda}
          {linhas.length > 0 && <span className="text-muted-foreground"> ({linhas.length})</span>}
        </p>
        {linhas.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nenhum material na lista ainda.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {linhas.map((l, i) => (
              <li key={l.id ?? `nova-${i}`} className="flex items-center gap-3 py-1 pr-1 pl-3">
                <span className="min-w-0 flex-1 truncate">{nome(l)}</span>
                <span className="shrink-0 font-semibold tabular-nums">{quantidade(l)}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-alerta size-10 shrink-0"
                  aria-label={`Tirar ${nome(l)} da lista`}
                  onClick={() => mudar(linhas.filter((_, j) => j !== i))}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
