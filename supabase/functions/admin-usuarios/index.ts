// =============================================================================
// Edge Function "admin-usuarios" — operações de conta que exigem a chave
// secreta do Supabase (nunca enviada ao app). Só o Master pode chamar.
//
// POST { acao: "criar", email, nome, senha }        → { id }
// POST { acao: "redefinir_senha", usuario_id, senha } → { ok: true }
//
// Vínculos com fazendas são gravados pelo próprio app (o RLS permite ao
// Master), para o histórico registrar quem fez.
// =============================================================================
import '@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from '@supabase/supabase-js'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function resposta(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}
const erro = (mensagem: string, status: number) => resposta({ erro: mensagem }, status)

/**
 * Chave do Supabase: prefere o formato antigo (JWT), que funciona em todas as
 * APIs; se não houver, usa o formato novo (SUPABASE_*_KEYS, um JSON).
 */
function chave(antiga: string, novas: string): string {
  const jwt = Deno.env.get(antiga)
  if (jwt) return jwt
  const json = Deno.env.get(novas)
  if (json) {
    const chaves = JSON.parse(json) as Record<string, string>
    const primeira = chaves.default ?? Object.values(chaves)[0]
    if (primeira) return primeira
  }
  throw new Error(`Chave do Supabase indisponível (${antiga}).`)
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
function senhaInvalida(senha: unknown): string | null {
  if (typeof senha !== 'string' || senha.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.'
  if (!/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) return 'A senha precisa ter letras e números.'
  if (senha.length > 72) return 'A senha pode ter no máximo 72 caracteres.'
  return null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return erro('Método não permitido.', 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const opcoes = { auth: { persistSession: false, autoRefreshToken: false } }
  const admin = createClient(url, chave('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'), opcoes)

  // Quem está chamando? (token da sessão do app)
  const autorizacao = req.headers.get('Authorization') ?? ''
  const token = autorizacao.replace(/^Bearer\s+/i, '')
  const { data: quem, error: erroLogin } = await admin.auth.getUser(token)
  if (!quem.user) {
    console.error('Login não reconhecido:', erroLogin?.message)
    return erro('Faça login novamente.', 401)
  }

  // A marca de Master é lida com o login da própria pessoa (o RLS deixa cada
  // um ler o próprio perfil) — não depende da chave secreta.
  const comoUsuario = createClient(url, chave('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS'), {
    ...opcoes,
    global: { headers: { Authorization: autorizacao } },
  })
  const { data: perfil, error: erroPerfil } = await comoUsuario
    .from('profiles')
    .select('is_master')
    .eq('id', quem.user.id)
    .maybeSingle()
  if (erroPerfil) console.error('Erro ao ler o perfil:', erroPerfil.message)
  if (!perfil?.is_master) return erro('Somente o Master pode fazer isto.', 403)

  let corpo: Record<string, unknown>
  try {
    corpo = await req.json()
  } catch {
    return erro('Pedido inválido.', 400)
  }

  if (corpo.acao === 'criar') {
    const email = String(corpo.email ?? '')
      .trim()
      .toLowerCase()
    const nome = String(corpo.nome ?? '').trim()
    if (!EMAIL.test(email)) return erro('Informe um e-mail válido.', 400)
    if (nome.length < 2 || nome.length > 120) return erro('Informe o nome (2 a 120 letras).', 400)
    const problemaSenha = senhaInvalida(corpo.senha)
    if (problemaSenha) return erro(problemaSenha, 400)

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: corpo.senha as string,
      email_confirm: true,
      user_metadata: { full_name: nome },
    })
    if (error) {
      console.error('Erro ao criar conta:', error.message)
      if (/already|registered|exists/i.test(error.message)) {
        return erro('Já existe uma conta com este e-mail.', 409)
      }
      return erro('Não foi possível criar a conta agora.', 500)
    }
    await admin.from('app_events').insert({
      user_id: quem.user.id,
      event_type: 'conta_criada',
      details: { conta: data.user.id, email },
    })
    return resposta({ id: data.user.id })
  }

  if (corpo.acao === 'redefinir_senha') {
    const usuarioId = String(corpo.usuario_id ?? '')
    const problemaSenha = senhaInvalida(corpo.senha)
    if (problemaSenha) return erro(problemaSenha, 400)

    const { error } = await admin.auth.admin.updateUserById(usuarioId, { password: corpo.senha as string })
    if (error) {
      console.error('Erro ao redefinir senha:', error.message)
      return erro('Conta não encontrada.', 404)
    }
    await admin.from('app_events').insert({
      user_id: quem.user.id,
      event_type: 'senha_redefinida',
      details: { conta: usuarioId },
    })
    return resposta({ ok: true })
  }

  return erro('Ação desconhecida.', 400)
})
