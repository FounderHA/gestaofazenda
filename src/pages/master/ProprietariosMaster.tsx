import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Check, Pencil, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pilula } from '@/components/ui/pilula'
import { atualizarProprietario, criarProprietario, mensagem } from '@/lib/admin'
import { listarProprietarios } from '@/lib/rebanho'

type Proprietario = { id: string; nome: string; ativo: boolean }

/** Proprietários dos animais (lista global, só o Master altera). */
export function ProprietariosMaster() {
  const [lista, setLista] = useState<Proprietario[] | null>(null)
  const [novo, setNovo] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(() => {
    listarProprietarios(true)
      .then(setLista)
      .catch((e) => setErro(mensagem(e)))
  }, [])
  useEffect(carregar, [carregar])

  async function executar(acao: () => Promise<unknown>) {
    setErro(null)
    try {
      await acao()
      carregar()
      return true
    } catch (e) {
      setErro(mensagem(e))
      return false
    }
  }

  return (
    <div>
      <form
        className="bg-card flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-end"
        onSubmit={async (e: FormEvent) => {
          e.preventDefault()
          if (await executar(() => criarProprietario(novo))) setNovo('')
        }}
      >
        <div className="flex-1 space-y-1.5">
          <label htmlFor="novo-dono" className="text-sm font-medium">
            Novo proprietário
          </label>
          <Input id="novo-dono" maxLength={80} value={novo} onChange={(e) => setNovo(e.target.value)} />
        </div>
        <Button type="submit" disabled={!novo.trim()}>
          <Plus aria-hidden />
          Adicionar
        </Button>
      </form>

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}

      <ul className="mt-6 space-y-2">
        {lista === null && <li className="text-muted-foreground text-sm">Carregando…</li>}
        {lista?.map((p) => (
          <Linha key={p.id} dono={p} executar={executar} />
        ))}
      </ul>
      <p className="text-muted-foreground mt-4 text-sm">
        Desativar tira o nome das opções de cadastro, mas mantém nos animais que já o têm.
      </p>
    </div>
  )
}

function Linha({
  dono,
  executar,
}: {
  dono: Proprietario
  executar: (a: () => Promise<unknown>) => Promise<boolean>
}) {
  const [editando, setEditando] = useState(false)
  const [nome, setNome] = useState(dono.nome)

  if (editando) {
    return (
      <li className="bg-card rounded-xl border p-3">
        <form
          className="flex items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await executar(() => atualizarProprietario(dono.id, { nome }))) setEditando(false)
          }}
        >
          <Input
            aria-label={`Novo nome para ${dono.nome}`}
            autoFocus
            maxLength={80}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
          <Button type="submit" size="icon" aria-label="Salvar nome" disabled={!nome.trim()}>
            <Check aria-hidden />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Cancelar"
            onClick={() => setEditando(false)}
          >
            <X aria-hidden />
          </Button>
        </form>
      </li>
    )
  }

  return (
    <li className="bg-card flex items-center gap-2 rounded-xl border p-3">
      <span className="flex-1 font-medium">{dono.nome}</span>
      {!dono.ativo && <Pilula>Inativo</Pilula>}
      <Button variant="ghost" size="sm" onClick={() => setEditando(true)}>
        <Pencil aria-hidden />
        Renomear
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => void executar(() => atualizarProprietario(dono.id, { ativo: !dono.ativo }))}
      >
        {dono.ativo ? 'Desativar' : 'Ativar'}
      </Button>
    </li>
  )
}
