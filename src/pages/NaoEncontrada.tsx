import { Link } from 'react-router'

export function NaoEncontrada() {
  return (
    <section className="py-16 text-center">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <Link to="/" className="text-primary mt-4 inline-block underline">
        Voltar ao início
      </Link>
    </section>
  )
}
