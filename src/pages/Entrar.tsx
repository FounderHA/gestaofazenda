import { useState, type FormEvent } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Navigate } from 'react-router'
import { useSessao } from '@/app/sessao'
import { FundoFazenda } from '@/components/layout/FundoFazenda'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { esquecerLogin, lembrarLogin, lerLoginLembrado } from '@/lib/lembrarLogin'

/** Tela de login (e-mail e senha). Contas são criadas pelo Master. */
export function Entrar() {
  const sessao = useSessao()
  const [lembrado] = useState(lerLoginLembrado)
  const [email, setEmail] = useState(lembrado?.email ?? '')
  const [senha, setSenha] = useState(lembrado?.senha ?? '')
  const [lembrar, setLembrar] = useState(lembrado !== null)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  if (sessao.estado === 'logado') return <Navigate to="/" replace />

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (sessao.estado !== 'deslogado') return
    setErro(null)
    setEnviando(true)
    const resultado = await sessao.entrar(email, senha)
    setEnviando(false)
    if (!resultado.ok) {
      setErro(resultado.mensagem)
      return
    }
    if (lembrar) lembrarLogin({ email, senha })
    else esquecerLogin()
  }

  const desabilitado = enviando || sessao.estado !== 'deslogado'

  return (
    <FundoFazenda>
      <h1 className="text-xl font-bold">Entrar</h1>
      <p className="text-muted-foreground mt-1 text-sm">Use o e-mail e a senha que você recebeu.</p>

      <form onSubmit={enviar} className="mt-6 space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-sm font-medium">
            E-mail
          </label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="senha" className="text-sm font-medium">
            Senha
          </label>
          <Input
            id="senha"
            type="password"
            autoComplete="current-password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="accent-primary size-5 shrink-0"
            checked={lembrar}
            onChange={(e) => {
              setLembrar(e.target.checked)
              if (!e.target.checked) esquecerLogin()
            }}
          />
          Lembrar e-mail e senha neste aparelho
        </label>

        {erro && (
          <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
            {erro}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={desabilitado || !email || !senha}>
          {enviando && <LoaderCircle className="animate-spin" aria-hidden />}
          {enviando ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>

      <p className="text-muted-foreground mt-6 text-center text-xs">
        Esqueceu a senha? Peça ao responsável pelo sistema para redefinir.
      </p>
    </FundoFazenda>
  )
}
