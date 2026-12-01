import { useState } from 'react'
import { Check, PackagePlus, Save, Trash2, Undo2 } from 'lucide-react'
import { CampoMateriais } from '@/components/atividades/CampoMateriais'
import { Button } from '@/components/ui/button'
import { Pilula } from '@/components/ui/pilula'
import { Painel } from '@/components/ui/painel'
import { Package } from 'lucide-react'
import { listarItens, listarUnidades, type Item, type OpcaoLista } from '@/lib/estoque'
import {
  comRascunho,
  incluirMateriais,
  LINHA_VAZIA,
  marcarComprado,
  removerMaterial,
  textoQuantidade,
  validarLinhas,
  type LinhaMaterial,
  type Material,
} from '@/lib/materiais'

/**
 * Materiais da atividade. Qualquer pessoa aponta o que falta (em atividade
 * pendente ou em andamento); o Admin marca como comprado.
 */
export function SecaoMateriais({
  fazendaId,
  tarefaId,
  materiais,
  aberta,
  podeIncluir,
  ehAdmin,
  usuarioId,
  aoMudar,
}: {
  fazendaId: string
  tarefaId: string
  materiais: Material[]
  aberta: boolean
  podeIncluir: boolean
  ehAdmin: boolean
  usuarioId: string
  aoMudar: () => void
}) {
  const [novas, setNovas] = useState<LinhaMaterial[] | null>(null)
  const [rascunho, setRascunho] = useState<LinhaMaterial>(LINHA_VAZIA)
  const [listas, setListas] = useState<{ itens: Item[]; unidades: OpcaoLista[] } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  if (materiais.length === 0 && !podeIncluir) return null

  async function abrir() {
    setErro(null)
    setNovas([])
    setRascunho(LINHA_VAZIA)
    if (!listas) {
      try {
        const [itens, unidades] = await Promise.all([listarItens(fazendaId), listarUnidades()])
        setListas({ itens, unidades })
      } catch {
        setErro('Não foi possível carregar a lista do estoque.')
      }
    }
  }

  async function agir(acao: () => Promise<void>) {
    setErro(null)
    setOcupado(true)
    try {
      await acao()
      aoMudar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally {
      setOcupado(false)
    }
  }

  async function salvar() {
    if (!novas) return
    const todas = comRascunho(novas, rascunho)
    if (todas.length === 0) {
      setErro('Inclua pelo menos um material.')
      return
    }
    const problema = validarLinhas(todas)
    if (problema) {
      setErro(problema)
      return
    }
    await agir(async () => {
      await incluirMateriais(fazendaId, tarefaId, todas)
      setNovas(null)
      setRascunho(LINHA_VAZIA)
    })
  }

  return (
    <Painel icone={Package} tom="atencao" titulo="Materiais necessários" total={materiais.length}>
      {materiais.length > 0 && (
        <ul className="bg-card divide-y rounded-xl border">
          {materiais.map((m) => {
            const falta = aberta && !m.comprado && m.saldo !== null && m.saldo < m.quantidade
            const podeRemover = aberta && (ehAdmin || (m.criadoPor === usuarioId && !m.comprado))
            return (
              <li key={m.id} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-medium">{m.nome}</span>
                    {m.saldo !== null && aberta && !m.comprado && (
                      <span
                        className={
                          falta ? 'text-alerta text-sm font-medium' : 'text-muted-foreground text-sm'
                        }
                      >
                        No estoque: {textoQuantidade({ quantidade: m.saldo, unidade: m.unidade })}
                        {falta ? ' (não é suficiente)' : ''}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{textoQuantidade(m)}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {m.comprado ? (
                    <Pilula tom="sucesso">Comprado</Pilula>
                  ) : (
                    <Pilula tom="atencao">Falta comprar</Pilula>
                  )}
                  {ehAdmin && aberta && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={ocupado}
                      onClick={() => void agir(() => marcarComprado(m.id, !m.comprado))}
                    >
                      {m.comprado ? <Undo2 aria-hidden /> : <Check aria-hidden />}
                      {m.comprado ? 'Desfazer compra' : 'Marcar como comprado'}
                    </Button>
                  )}
                  {podeRemover && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-alerta ml-auto"
                      aria-label={`Remover ${m.nome}`}
                      disabled={ocupado}
                      onClick={() => {
                        if (confirm(`Remover "${m.nome}" da lista de materiais?`))
                          void agir(() => removerMaterial(m.id))
                      }}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {novas ? (
        <div className="bg-muted/40 mt-3 space-y-3 rounded-xl border p-4">
          <CampoMateriais
            legenda="O que está faltando"
            linhas={novas}
            mudar={setNovas}
            rascunho={rascunho}
            mudarRascunho={setRascunho}
            itens={listas?.itens ?? []}
            unidades={listas?.unidades ?? []}
          />
          <div className="flex gap-2">
            <Button disabled={ocupado} onClick={() => void salvar()}>
              <Save aria-hidden />
              {ocupado ? 'Salvando…' : 'Salvar materiais'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setNovas(null)
                setErro(null)
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        podeIncluir && (
          <Button variant="outline" className="mt-3 h-10" onClick={() => void abrir()}>
            <PackagePlus aria-hidden />
            Apontar material que falta
          </Button>
        )
      )}

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-3 rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}
    </Painel>
  )
}
