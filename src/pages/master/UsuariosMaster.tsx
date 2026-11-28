import { useCallback, useEffect, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { KeyRound, Plus, RefreshCw, Trash2, UserPlus, Users, X } from 'lucide-react'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Input } from '@/components/ui/input'
import { Pilula } from '@/components/ui/pilula'
import { Select } from '@/components/ui/select'
import {
  criarConta,
  gerarSenha,
  listarFazendas,
  listarUsuarios,
  mensagem,
  mudarPapel,
  NOME_PAPEL,
  redefinirSenha,
  removerVinculo,
  vincular,
  type FazendaAdmin,
  type PapelFazenda,
  type UsuarioAdmin,
} from '@/lib/admin'

export function UsuariosMaster() {
  const { perfil, recarregar } = useSessaoLogada()
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[] | null>(null)
  const [fazendas, setFazendas] = useState<FazendaAdmin[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)

  const carregar = useCallback(() => {
    Promise.all([listarUsuarios(), listarFazendas()])
      .then(([u, f]) => {
        setUsuarios(u)
        setFazendas(f)
      })
      .catch((e) => setErro(mensagem(e)))
  }, [])

  useEffect(carregar, [carregar])

  /** Roda uma ação, mostra o erro se houver e recarrega a lista. */
  const executar = useCallback(
    async (acao: () => Promise<unknown>) => {
      setErro(null)
      try {
        await acao()
        carregar()
        recarregar()
        return true
      } catch (e) {
        setErro(mensagem(e))
        return false
      }
    },
    [carregar, recarregar],
  )

  return (
    <div>
      {criando ? (
        <NovaConta fazendas={fazendas} executar={executar} aoFechar={() => setCriando(false)} />
      ) : (
        <Button onClick={() => setCriando(true)}>
          <UserPlus aria-hidden />
          Nova conta
        </Button>
      )}

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}

      <ul className="mt-6 space-y-3">
        {usuarios === null && <li className="text-muted-foreground text-sm">Carregando…</li>}
        {usuarios?.length === 0 && (
          <li>
            <EstadoVazio icone={Users} texto="Nenhuma conta encontrada." />
          </li>
        )}
        {usuarios?.map((u) => (
          <CartaoUsuario
            key={u.id}
            usuario={u}
            souEu={u.id === perfil.id}
            fazendas={fazendas}
            executar={executar}
          />
        ))}
      </ul>
    </div>
  )
}

type Executar = (acao: () => Promise<unknown>) => Promise<boolean>

function NovaConta({
  fazendas,
  executar,
  aoFechar,
}: {
  fazendas: FazendaAdmin[]
  executar: Executar
  aoFechar: () => void
}) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState(gerarSenha)
  const [fazendaId, setFazendaId] = useState(fazendas.length === 1 ? fazendas[0].id : '')
  const [papel, setPapel] = useState<PapelFazenda>('operator')
  const [enviando, setEnviando] = useState(false)
  const [criada, setCriada] = useState<{ email: string; senha: string } | null>(null)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    const ok = await executar(async () => {
      const { id } = await criarConta({ nome, email, senha })
      if (fazendaId) await vincular(id, fazendaId, papel)
    })
    setEnviando(false)
    if (ok) setCriada({ email: email.trim().toLowerCase(), senha })
  }

  if (criada) {
    return (
      <Caixa titulo="Conta criada" aoFechar={aoFechar}>
        <p className="text-sm">Passe estes dados para a pessoa. A senha não aparece de novo.</p>
        <Credenciais email={criada.email} senha={criada.senha} />
        <Button className="mt-4 w-full" variant="outline" onClick={aoFechar}>
          Concluir
        </Button>
      </Caixa>
    )
  }

  return (
    <Caixa titulo="Nova conta" aoFechar={aoFechar}>
      <form onSubmit={enviar} className="space-y-4">
        <Campo id="nc-nome" rotulo="Nome">
          <Input id="nc-nome" maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} />
        </Campo>
        <Campo id="nc-email" rotulo="E-mail">
          <Input
            id="nc-email"
            type="email"
            inputMode="email"
            autoCapitalize="none"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Campo>
        <Campo id="nc-senha" rotulo="Senha inicial">
          <div className="flex gap-2">
            <Input
              id="nc-senha"
              className="font-mono"
              autoComplete="off"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Gerar outra senha"
              onClick={() => setSenha(gerarSenha())}
            >
              <RefreshCw aria-hidden />
            </Button>
          </div>
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="nc-fazenda" rotulo="Fazenda">
            <Select id="nc-fazenda" value={fazendaId} onChange={(e) => setFazendaId(e.target.value)}>
              <option value="">Sem fazenda por enquanto</option>
              {fazendas.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo id="nc-papel" rotulo="Papel">
            <SelectPapel id="nc-papel" value={papel} onChange={setPapel} disabled={!fazendaId} />
          </Campo>
        </div>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={enviando || !nome.trim() || !email.trim() || !senha}
        >
          <UserPlus aria-hidden />
          {enviando ? 'Criando…' : 'Criar conta'}
        </Button>
      </form>
    </Caixa>
  )
}

function CartaoUsuario({
  usuario,
  souEu,
  fazendas,
  executar,
}: {
  usuario: UsuarioAdmin
  souEu: boolean
  fazendas: FazendaAdmin[]
  executar: Executar
}) {
  const [adicionando, setAdicionando] = useState(false)
  const [novaFazenda, setNovaFazenda] = useState('')
  const [novoPapel, setNovoPapel] = useState<PapelFazenda>('operator')
  const [novaSenha, setNovaSenha] = useState<string | null>(null)
  const [senhaSalva, setSenhaSalva] = useState(false)

  const disponiveis = fazendas.filter((f) => !usuario.vinculos.some((v) => v.fazendaId === f.id))

  return (
    <li className="bg-card rounded-xl border p-4">
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {usuario.nome} {souEu && <span className="text-muted-foreground font-normal">(você)</span>}
          </p>
          <p className="text-muted-foreground truncate text-sm">{usuario.email}</p>
        </div>
        {usuario.isMaster && <Pilula tom="destaque">Master</Pilula>}
      </div>

      {usuario.isMaster ? (
        <p className="text-muted-foreground mt-3 text-sm">Acesso a todas as fazendas.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {usuario.vinculos.length === 0 && (
            <li className="text-muted-foreground text-sm">Sem acesso a nenhuma fazenda.</li>
          )}
          {usuario.vinculos.map((v) => (
            <li key={v.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{v.fazendaNome}</span>
              <SelectPapel
                aria-label={`Papel em ${v.fazendaNome}`}
                className="h-10 w-40"
                value={v.papel}
                onChange={(p) => void executar(() => mudarPapel(v.id, p))}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remover acesso a ${v.fazendaNome}`}
                onClick={() => {
                  if (confirm(`Remover o acesso de ${usuario.nome} à ${v.fazendaNome}?`)) {
                    void executar(() => removerVinculo(v.id))
                  }
                }}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {adicionando && (
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await executar(() => vincular(usuario.id, novaFazenda, novoPapel))) {
              setAdicionando(false)
              setNovaFazenda('')
            }
          }}
        >
          <Select
            aria-label="Fazenda"
            className="h-10"
            value={novaFazenda}
            onChange={(e) => setNovaFazenda(e.target.value)}
          >
            <option value="">Escolha a fazenda</option>
            {disponiveis.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </Select>
          <SelectPapel
            aria-label="Papel"
            className="h-10 sm:w-44"
            value={novoPapel}
            onChange={setNovoPapel}
          />
          <Button type="submit" size="sm" className="h-10" disabled={!novaFazenda}>
            Adicionar
          </Button>
        </form>
      )}

      {novaSenha !== null && (
        <div className="bg-muted mt-3 rounded-lg p-3">
          {senhaSalva ? (
            <>
              <p className="text-sm font-medium">Senha redefinida. Passe a nova senha para a pessoa:</p>
              <Credenciais email={usuario.email} senha={novaSenha} />
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => {
                  setNovaSenha(null)
                  setSenhaSalva(false)
                }}
              >
                Concluir
              </Button>
            </>
          ) : (
            <form
              className="space-y-2"
              onSubmit={async (e) => {
                e.preventDefault()
                if (await executar(() => redefinirSenha(usuario.id, novaSenha))) setSenhaSalva(true)
              }}
            >
              <label htmlFor={`senha-${usuario.id}`} className="text-sm font-medium">
                Nova senha para {usuario.nome}
              </label>
              <div className="flex gap-2">
                <Input
                  id={`senha-${usuario.id}`}
                  className="h-10 font-mono"
                  autoComplete="off"
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-10"
                  aria-label="Gerar outra senha"
                  onClick={() => setNovaSenha(gerarSenha())}
                >
                  <RefreshCw aria-hidden />
                </Button>
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={novaSenha.length < 8}>
                  Salvar nova senha
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setNovaSenha(null)}>
                  Cancelar
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {!usuario.isMaster && !adicionando && disponiveis.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => setAdicionando(true)}>
            <Plus aria-hidden />
            Dar acesso a fazenda
          </Button>
        )}
        {!souEu && novaSenha === null && (
          <Button variant="outline" size="sm" onClick={() => setNovaSenha(gerarSenha())}>
            <KeyRound aria-hidden />
            Redefinir senha
          </Button>
        )}
      </div>
    </li>
  )
}

function SelectPapel({
  value,
  onChange,
  ...props
}: Omit<ComponentProps<'select'>, 'value' | 'onChange'> & {
  value: PapelFazenda
  onChange: (papel: PapelFazenda) => void
}) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value as PapelFazenda)} {...props}>
      <option value="operator">{NOME_PAPEL.operator}</option>
      <option value="admin">{NOME_PAPEL.admin}</option>
    </Select>
  )
}

function Credenciais({ email, senha }: { email: string; senha: string }) {
  return (
    <dl className="bg-background mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-md border p-3 text-sm">
      <dt className="text-muted-foreground">E-mail</dt>
      <dd className="font-medium break-all">{email}</dd>
      <dt className="text-muted-foreground">Senha</dt>
      <dd className="font-mono font-semibold">{senha}</dd>
    </dl>
  )
}

function Caixa({
  titulo,
  aoFechar,
  children,
}: {
  titulo: string
  aoFechar: () => void
  children: ReactNode
}) {
  return (
    <section aria-label={titulo} className="bg-card rounded-xl border p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold">{titulo}</h2>
        <Button variant="ghost" size="icon" aria-label="Fechar" onClick={aoFechar}>
          <X aria-hidden />
        </Button>
      </div>
      {children}
    </section>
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
