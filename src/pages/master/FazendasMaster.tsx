import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Building2, Check, Pencil, Plus, X } from 'lucide-react'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Input } from '@/components/ui/input'
import { criarFazenda, listarFazendas, mensagem, renomearFazenda, type FazendaAdmin } from '@/lib/admin'

export function FazendasMaster() {
  const { recarregar } = useSessaoLogada()
  const [fazendas, setFazendas] = useState<FazendaAdmin[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [novoNome, setNovoNome] = useState('')
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(() => {
    listarFazendas()
      .then(setFazendas)
      .catch((e) => setErro(mensagem(e)))
  }, [])

  useEffect(carregar, [carregar])

  async function criar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setSalvando(true)
    try {
      await criarFazenda(novoNome)
      setNovoNome('')
      carregar()
      recarregar()
    } catch (e) {
      setErro(mensagem(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div>
      <form
        onSubmit={criar}
        className="bg-card flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1 space-y-1.5">
          <label htmlFor="nova-fazenda" className="text-sm font-medium">
            Nova fazenda
          </label>
          <Input
            id="nova-fazenda"
            placeholder="Nome da fazenda"
            maxLength={120}
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={salvando || novoNome.trim().length === 0}>
          <Plus aria-hidden />
          Criar fazenda
        </Button>
      </form>

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}

      <ul className="mt-6 space-y-2">
        {fazendas === null && <li className="text-muted-foreground text-sm">Carregando…</li>}
        {fazendas?.length === 0 && (
          <li>
            <EstadoVazio icone={Building2} texto="Nenhuma fazenda cadastrada." />
          </li>
        )}
        {fazendas?.map((f) => (
          <LinhaFazenda
            key={f.id}
            fazenda={f}
            aoSalvar={() => {
              carregar()
              recarregar()
            }}
            aoErrar={setErro}
          />
        ))}
      </ul>
    </div>
  )
}

function LinhaFazenda({
  fazenda,
  aoSalvar,
  aoErrar,
}: {
  fazenda: FazendaAdmin
  aoSalvar: () => void
  aoErrar: (msg: string) => void
}) {
  const [editando, setEditando] = useState(false)
  const [nome, setNome] = useState(fazenda.nome)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    try {
      await renomearFazenda(fazenda.id, nome)
      setEditando(false)
      aoSalvar()
    } catch (e) {
      aoErrar(mensagem(e))
    }
  }

  return (
    <li className="bg-card rounded-xl border p-4">
      {editando ? (
        <form onSubmit={salvar} className="flex items-center gap-2">
          <Input
            aria-label={`Novo nome para ${fazenda.nome}`}
            autoFocus
            maxLength={120}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
          <Button type="submit" size="icon" aria-label="Salvar nome" disabled={nome.trim().length === 0}>
            <Check aria-hidden />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Cancelar"
            onClick={() => {
              setNome(fazenda.nome)
              setEditando(false)
            }}
          >
            <X aria-hidden />
          </Button>
        </form>
      ) : (
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <p className="font-semibold">{fazenda.nome}</p>
            <p className="text-muted-foreground text-sm">
              {fazenda.pessoas === 1 ? '1 pessoa com acesso' : `${fazenda.pessoas} pessoas com acesso`}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setEditando(true)}>
            <Pencil aria-hidden />
            Renomear
          </Button>
        </div>
      )}
    </li>
  )
}
