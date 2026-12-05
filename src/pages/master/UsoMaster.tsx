import { useEffect, useState } from 'react'
import { Database, ExternalLink, Image, RefreshCw, Users, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LIMITES_GRATIS, linkUsoSupabase, obterUso, tamanhoBR, type UsoSistema } from '@/lib/admin'
import { cn } from '@/lib/utils'

/** Nomes amigáveis das tabelas (as que mais pesam aparecem no fim da tela). */
const NOME_TABELA: Record<string, string> = {
  animals: 'Animais',
  animal_events: 'Histórico dos animais',
  animal_photos: 'Fotos dos animais (registros)',
  audit_log: 'Registro de alterações',
  app_events: 'Eventos do app',
  milk_entries: 'Leite',
  stock_items: 'Itens do estoque',
  stock_movements: 'Movimentações do estoque',
  tasks: 'Atividades',
  task_updates: 'Andamento das atividades',
  task_materials: 'Materiais das atividades',
  task_photos: 'Fotos das atividades (registros)',
  expenses: 'Despesas',
  repro_batches: 'Lotes de IATF',
  repro_batch_animals: 'Animais dos lotes de IATF',
  repro_batch_steps: 'Passos dos lotes de IATF',
  semen: 'Sêmen',
  profiles: 'Perfis',
  farms: 'Fazendas',
  farm_members: 'Acessos às fazendas',
}

/** Uso do sistema × limites do plano grátis do Supabase. */
export function UsoMaster() {
  const [uso, setUso] = useState<UsoSistema | null>(null)
  const [erro, setErro] = useState(false)
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let ativo = true
    obterUso()
      .then((u) => {
        if (!ativo) return
        setUso(u)
        setErro(false)
      })
      .catch(() => ativo && setErro(true))
    return () => {
      ativo = false
    }
  }, [versao])

  if (erro) {
    return (
      <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
        Não foi possível ler o uso do sistema.
      </p>
    )
  }
  if (!uso) return <p className="text-muted-foreground text-sm">Carregando…</p>

  const maiorTabela = Math.max(1, ...uso.tabelas.map((t) => t.bytes))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">Plano grátis do Supabase (banco de dados e fotos).</p>
        <Button variant="outline" size="sm" onClick={() => setVersao((v) => v + 1)}>
          <RefreshCw aria-hidden />
          Atualizar
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Medidor
          icone={Database}
          titulo="Banco de dados"
          usado={uso.bancoBytes}
          limite={LIMITES_GRATIS.bancoBytes}
          texto={`${tamanhoBR(uso.bancoBytes)} de ${tamanhoBR(LIMITES_GRATIS.bancoBytes)}`}
        />
        <Medidor
          icone={Image}
          titulo="Fotos"
          usado={uso.fotosBytes}
          limite={LIMITES_GRATIS.fotosBytes}
          texto={`${tamanhoBR(uso.fotosBytes)} de ${tamanhoBR(LIMITES_GRATIS.fotosBytes)}`}
          detalhe={`${uso.fotosQtd.toLocaleString('pt-BR')} ${uso.fotosQtd === 1 ? 'arquivo' : 'arquivos'}`}
        />
        <Medidor
          icone={Users}
          titulo="Usuários ativos"
          usado={uso.ativos30d}
          limite={LIMITES_GRATIS.contasAtivas}
          texto={`${uso.ativos30d.toLocaleString('pt-BR')} de ${LIMITES_GRATIS.contasAtivas.toLocaleString('pt-BR')}`}
          detalhe={`Entraram nos últimos 30 dias · ${uso.contas} ${uso.contas === 1 ? 'conta' : 'contas'} no total`}
        />
      </div>

      <section className="bg-card rounded-xl border p-4">
        <h2 className="font-semibold">Transferência de dados</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Limite grátis: {LIMITES_GRATIS.transferenciaGB} GB por mês. Esse número o Supabase só mostra no
          painel dele (o app não tem acesso seguro a ele).
        </p>
        <a
          href={linkUsoSupabase()}
          target="_blank"
          rel="noreferrer"
          className="hover:bg-muted mt-3 inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium"
        >
          <ExternalLink className="size-4" aria-hidden />
          Ver no Supabase
        </a>
        <p className="text-muted-foreground mt-3 text-xs">
          O site (Cloudflare) não tem limite de transferência no plano grátis.
        </p>
      </section>

      <section className="bg-card rounded-xl border p-4">
        <h2 className="font-semibold">O que mais ocupa o banco</h2>
        <ul className="mt-3 space-y-2.5">
          {uso.tabelas.map((t) => (
            <li key={t.nome}>
              <div className="flex justify-between gap-3 text-sm">
                <span>{NOME_TABELA[t.nome] ?? t.nome}</span>
                <span className="text-muted-foreground tabular-nums">{tamanhoBR(t.bytes)}</span>
              </div>
              <div className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full">
                <div
                  className="bg-info h-full rounded-full"
                  style={{ width: `${(t.bytes / maiorTabela) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground mt-3 text-xs">
          O tamanho do banco inclui a estrutura do próprio Supabase (alguns MB fixos).
        </p>
      </section>
    </div>
  )
}

function Medidor({
  icone: Icone,
  titulo,
  usado,
  limite,
  texto,
  detalhe,
}: {
  icone: LucideIcon
  titulo: string
  usado: number
  limite: number
  texto: string
  detalhe?: string
}) {
  const pct = Math.min(100, (usado / limite) * 100)
  const tom = pct >= 90 ? 'alerta' : pct >= 70 ? 'atencao' : 'sucesso'
  const rotuloPct = pct > 0 && pct < 1 ? '< 1%' : `${Math.round(pct)}%`
  return (
    <section className="bg-card rounded-xl border p-4" aria-label={titulo}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Icone className="text-muted-foreground size-4" aria-hidden />
          {titulo}
        </h2>
        <span
          className={cn(
            'text-xl font-bold tabular-nums',
            tom === 'alerta' ? 'text-alerta' : tom === 'atencao' ? 'text-atencao' : 'text-sucesso',
          )}
        >
          {rotuloPct}
        </span>
      </div>
      <div
        className="bg-muted mt-3 h-2.5 overflow-hidden rounded-full"
        role="meter"
        aria-label={`${titulo}: ${rotuloPct} do limite grátis`}
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn(
            'h-full rounded-full',
            tom === 'alerta' ? 'bg-alerta' : tom === 'atencao' ? 'bg-atencao' : 'bg-sucesso',
          )}
          style={{ width: `${Math.max(pct, usado > 0 ? 1 : 0)}%` }}
        />
      </div>
      <p className="mt-2 text-sm font-medium tabular-nums">{texto}</p>
      {detalhe && <p className="text-muted-foreground mt-0.5 text-xs">{detalhe}</p>}
    </section>
  )
}
