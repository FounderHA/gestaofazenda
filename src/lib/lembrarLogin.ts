/**
 * "Lembrar e-mail e senha" da tela de login. Fica só neste aparelho
 * (localStorage) e só quando a pessoa marca a caixa.
 */
export const CHAVE_LOGIN = 'gf:ultimo-login'

export interface LoginLembrado {
  email: string
  senha: string
}

export function lerLoginLembrado(): LoginLembrado | null {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_LOGIN) ?? 'null') as Partial<LoginLembrado> | null
    if (!bruto || typeof bruto.email !== 'string' || typeof bruto.senha !== 'string') return null
    return { email: bruto.email, senha: bruto.senha }
  } catch {
    return null
  }
}

export function lembrarLogin(dados: LoginLembrado) {
  try {
    localStorage.setItem(CHAVE_LOGIN, JSON.stringify({ email: dados.email.trim(), senha: dados.senha }))
  } catch {
    // Armazenamento indisponível (modo privado etc.): não lembra.
  }
}

export function esquecerLogin() {
  try {
    localStorage.removeItem(CHAVE_LOGIN)
  } catch {
    // Nada a fazer.
  }
}
