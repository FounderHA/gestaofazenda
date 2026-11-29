import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Pencil, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pilula } from '@/components/ui/pilula'
import { mensagem } from '@/lib/admin'
import {
  ativarFornecedor,
  listarFornecedores,
  salvarFornecedor,
  type DadosFornecedor,
  type Fornecedor,
} from '@/lib/estoque'

const VAZIO: DadosFornecedor = { nome: '', documento: '', telefone: '', cidade: '', obs: '' }

/** Fornecedores (lista global, só o Master altera). Usados nas entradas do estoque. */
export function FornecedoresMaster() {
  const [lista, setLista] = useState<Fornecedor[] | null>(null)
  const [editando, setEditando] = useState<Fornecedor | 'novo' | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(() => {
    listarFornecedores(true)
      .then(setLista)
      .catch((e) => setErro(mensagem(e)))
  }, [])
  useEffect(carregar, [carregar])

  return (
    <div>
      {editando ? (
        <FormFornecedor
          inicial={editando === 'novo' ? null : editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={async (d) => {
            await salvarFornecedor(d, editando === 'novo' ? undefined : editando.id)
            setEditando(null)
            carregar()
          }}
        />
      ) : (
        <Button onClick={() => setEditando('novo')}>
          <Plus aria-hidden />
          Novo fornecedor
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
          <li className="text-muted-foreground text-sm">Nenhum fornecedor cadastrado.</li>
        )}
        {lista?.map((f) => (
          <li key={f.id} className="bg-card flex flex-wrap items-center gap-2 rounded-xl border p-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{f.nome}</p>
              <p className="text-muted-foreground text-sm">
                {[f.cidade, f.telefone, f.documento].filter(Boolean).join(' · ') || '—'}
              </p>
            </div>
            {!f.ativo && <Pilula>Inativo</Pilula>}
            <Button variant="ghost" size="sm" onClick={() => setEditando(f)}>
              <Pencil aria-hidden />
              Editar
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                setErro(null)
                try {
                  await ativarFornecedor(f.id, !f.ativo)
                  carregar()
                } catch (e) {
                  setErro(mensagem(e))
                }
              }}
            >
              {f.ativo ? 'Desativar' : 'Ativar'}
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground mt-4 text-sm">
        Desativar tira o fornecedor das opções de entrada, mas mantém nas compras já lançadas.
      </p>
    </div>
  )
}

function FormFornecedor({
  inicial,
  aoFechar,
  aoSalvar,
}: {
  inicial: Fornecedor | null
  aoFechar: () => void
  aoSalvar: (d: DadosFornecedor) => Promise<void>
}) {
  const [d, setD] = useState<DadosFornecedor>(
    inicial
      ? {
          nome: inicial.nome,
          documento: inicial.documento ?? '',
          telefone: inicial.telefone ?? '',
          cidade: inicial.cidade ?? '',
          obs: inicial.obs ?? '',
        }
      : VAZIO,
  )
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const mudar = (k: keyof DadosFornecedor, v: string) => setD((x) => ({ ...x, [k]: v }))

  return (
    <form
      aria-label={inicial ? 'Editar fornecedor' : 'Novo fornecedor'}
      className="bg-card space-y-4 rounded-xl border p-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setErro(null)
        setEnviando(true)
        try {
          await aoSalvar(d)
        } catch (e) {
          setErro(mensagem(e))
          setEnviando(false)
        }
      }}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{inicial ? 'Editar fornecedor' : 'Novo fornecedor'}</h3>
        <Button type="button" variant="ghost" size="icon" aria-label="Fechar" onClick={aoFechar}>
          <X aria-hidden />
        </Button>
      </div>
      <Campo id="forn-nome" rotulo="Nome">
        <Input
          id="forn-nome"
          maxLength={120}
          autoFocus
          value={d.nome}
          onChange={(e) => mudar('nome', e.target.value)}
        />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo id="forn-doc" rotulo="CNPJ/CPF (opcional)">
          <Input
            id="forn-doc"
            maxLength={20}
            value={d.documento}
            onChange={(e) => mudar('documento', e.target.value)}
          />
        </Campo>
        <Campo id="forn-tel" rotulo="Telefone (opcional)">
          <Input
            id="forn-tel"
            type="tel"
            maxLength={30}
            value={d.telefone}
            onChange={(e) => mudar('telefone', e.target.value)}
          />
        </Campo>
        <Campo id="forn-cidade" rotulo="Cidade (opcional)">
          <Input
            id="forn-cidade"
            maxLength={80}
            value={d.cidade}
            onChange={(e) => mudar('cidade', e.target.value)}
          />
        </Campo>
      </div>
      <Campo id="forn-obs" rotulo="Observações (opcional)">
        <Input id="forn-obs" maxLength={500} value={d.obs} onChange={(e) => mudar('obs', e.target.value)} />
      </Campo>
      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={enviando || !d.nome.trim()}>
          {enviando ? 'Salvando…' : 'Salvar'}
        </Button>
        <Button type="button" variant="ghost" onClick={aoFechar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

function Campo({ id, rotulo, children }: { id: string; rotulo: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {rotulo}
      </label>
      {children}
    </div>
  )
}
