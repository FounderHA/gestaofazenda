import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus, X } from 'lucide-react'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pilula } from '@/components/ui/pilula'
import { ativarInseminador, listarInseminadores, salvarInseminador, type Inseminador } from '@/lib/reproducao'

/** Inseminadores da fazenda ativa (só o Master cadastra). Sem exclusão: desativa. */
export function InseminadoresMaster() {
  const { fazendaAtiva } = useSessaoLogada()
  const fazendaId = fazendaAtiva!.id
  const [lista, setLista] = useState<Inseminador[] | null>(null)
  const [editando, setEditando] = useState<Inseminador | 'novo' | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(() => {
    listarInseminadores(fazendaId, true)
      .then(setLista)
      .catch(() => setErro('Não foi possível carregar os inseminadores.'))
  }, [fazendaId])
  useEffect(carregar, [carregar])

  async function alternar(i: Inseminador) {
    setErro(null)
    try {
      await ativarInseminador(i.id, !i.ativo)
      carregar()
    } catch {
      setErro('Não foi possível alterar o inseminador.')
    }
  }

  return (
    <div>
      <p className="text-muted-foreground mb-4 text-sm">
        Inseminadores da fazenda <strong className="text-foreground">{fazendaAtiva!.nome}</strong>. Eles
        aparecem numa lista ao registrar a inseminação.
      </p>

      {editando ? (
        <FormInseminador
          inicial={editando === 'novo' ? null : editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={async (nome) => {
            await salvarInseminador(fazendaId, nome, editando === 'novo' ? undefined : editando.id)
            setEditando(null)
            carregar()
          }}
        />
      ) : (
        <Button onClick={() => setEditando('novo')}>
          <Plus aria-hidden />
          Novo inseminador
        </Button>
      )}

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}

      <ul className="mt-6 space-y-2">
        {lista === null && <li className="text-muted-foreground text-sm">Carregando…</li>}
        {lista?.length === 0 && (
          <li className="text-muted-foreground text-sm">Nenhum inseminador cadastrado nesta fazenda.</li>
        )}
        {lista?.map((i) => (
          <li key={i.id} className="bg-card flex flex-wrap items-center gap-3 rounded-xl border p-3">
            <p className="min-w-0 flex-1 font-semibold">{i.nome}</p>
            {!i.ativo && <Pilula tom="neutro">Inativo</Pilula>}
            <Button variant="ghost" size="sm" onClick={() => setEditando(i)}>
              <Pencil aria-hidden />
              Editar
            </Button>
            <Button variant="outline" size="sm" onClick={() => alternar(i)}>
              {i.ativo ? 'Desativar' : 'Reativar'}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FormInseminador({
  inicial,
  aoFechar,
  aoSalvar,
}: {
  inicial: Inseminador | null
  aoFechar: () => void
  aoSalvar: (nome: string) => Promise<void>
}) {
  const [nome, setNome] = useState(inicial?.nome ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      await aoSalvar(nome)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setEnviando(false)
    }
  }

  const titulo = inicial ? 'Editar inseminador' : 'Novo inseminador'
  return (
    <form onSubmit={enviar} aria-label={titulo} className="bg-card space-y-4 rounded-xl border p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{titulo}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Fechar" onClick={aoFechar}>
          <X aria-hidden />
        </Button>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="ins-nome" className="text-sm font-medium">
          Nome
        </label>
        <Input id="ins-nome" maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
      </div>
      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={enviando || !nome.trim()}>
          {enviando ? 'Salvando…' : 'Salvar'}
        </Button>
        <Button type="button" variant="ghost" onClick={aoFechar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
