import { useEffect, useState } from 'react'
import { ChevronRight, HeartPulse, Hourglass, ListChecks, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Painel } from '@/components/ui/painel'
import { Pilula } from '@/components/ui/pilula'
import { listarProtocolos, resumoDoModelo, type Protocolo } from '@/lib/reproducao'
import { cn } from '@/lib/utils'

/**
 * Aba Reprodução (IATF). Etapa 1: modelos de protocolo. Os lotes e a agenda
 * chegam nas próximas etapas.
 */
export function Reproducao() {
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const podeEditar = papelAtual(sessao) !== 'operator'
  const [modelos, setModelos] = useState<Protocolo[] | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    listarProtocolos(fazendaId)
      .then(setModelos)
      .catch(() => setErro(true))
  }, [fazendaId])

  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="bg-sucesso-suave text-sucesso border-sucesso/30 flex size-10 shrink-0 items-center justify-center rounded-xl border">
          <HeartPulse className="size-5" aria-hidden />
        </span>
        <h1 className="text-3xl font-bold tracking-tight">Reprodução</h1>
      </div>
      <p className="text-muted-foreground mt-2">Protocolos de IATF: modelos, lotes e agenda.</p>

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          Não foi possível carregar os modelos. Confira a internet e tente de novo.
        </p>
      )}

      <Painel
        titulo="Modelos de protocolo"
        icone={ListChecks}
        tom="sucesso"
        total={modelos?.filter((m) => m.ativo).length}
      >
        {podeEditar && (
          <Link
            to="/reproducao/modelos/novo"
            className="bg-marca text-marca-foreground hover:bg-marca/90 mb-3 inline-flex h-11 items-center gap-2 rounded-md px-4 font-medium"
          >
            <Plus className="size-5" aria-hidden />
            Novo modelo
          </Link>
        )}
        {modelos === null ? (
          <EstadoVazio icone={Hourglass} texto="Carregando…" />
        ) : modelos.length === 0 ? (
          <EstadoVazio
            icone={ListChecks}
            texto={
              podeEditar
                ? 'Nenhum modelo ainda. Crie o primeiro, por exemplo "IATF D0-D9-D11".'
                : 'Nenhum modelo cadastrado ainda.'
            }
          />
        ) : (
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {modelos.map((m) => (
              <li key={m.id}>
                <CartaoModelo modelo={m} clicavel={podeEditar} />
              </li>
            ))}
          </ul>
        )}
      </Painel>
    </div>
  )
}

function CartaoModelo({ modelo: m, clicavel }: { modelo: Protocolo; clicavel: boolean }) {
  const produtos = m.passos.reduce((n, s) => n + s.produtos.length, 0)
  const conteudo = (
    <>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold">{m.nome}</span>
          {!m.ativo && <Pilula tom="neutro">Inativo</Pilula>}
        </span>
        <span className="text-muted-foreground mt-1 block text-sm">{resumoDoModelo(m)}</span>
        <span className="text-muted-foreground mt-0.5 block text-xs">
          {m.repasse ? `Com repasse do touro ${m.diasRepasse} dias após a IATF` : 'Sem repasse com touro'}
          {' · '}
          {produtos === 0 ? 'sem produtos' : `${produtos} ${produtos === 1 ? 'produto' : 'produtos'}`}
        </span>
      </span>
      {clicavel && <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden />}
    </>
  )
  const classes = cn(
    'bg-card flex items-center gap-3 rounded-xl border px-3 py-3',
    !m.ativo && 'opacity-70',
    clicavel && 'hover:bg-muted transition-colors',
  )
  return clicavel ? (
    <Link to={`/reproducao/modelos/${m.id}`} className={classes}>
      {conteudo}
    </Link>
  ) : (
    <div className={classes}>{conteudo}</div>
  )
}
