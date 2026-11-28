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

/** Chave secreta: formato novo (SUPABASE_SECRET_KEYS) ou antigo (service_role). */
function chaveSecreta(): string {
  const novas = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (novas) {
    const chaves = JSON.parse(novas) as Record<string, string>
    const primeira = chaves.default ?? Object.values(chaves)[0]
    if (primeira) return primeira
  }
  const antiga = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!antiga) throw new Error('Chave secreta do Supabase indisponível.')
  return antiga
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

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, chaveSecreta(), {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Quem está chamando? (token da sessão do app)
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const { data: quem } = await admin.auth.getUser(token)
  if (!quem.user) return erro('Faça login novamente.', 401)

  const { data: perfil } = await admin.from('profiles').select('is_master').eq('id', quem.user.id).single()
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
    if (error) return erro('Conta não encontrada.', 404)
    await admin.from('app_events').insert({
      user_id: quem.user.id,
      event_type: 'senha_redefinida',
      details: { conta: usuarioId },
    })
    return resposta({ ok: true })
  }

  return erro('Ação desconhecida.', 400)
})
