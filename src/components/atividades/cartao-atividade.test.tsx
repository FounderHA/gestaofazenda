import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { CartaoAtividade } from '@/components/atividades/CartaoAtividade'
import type { Atividade } from '@/lib/atividades'
import type { Material } from '@/lib/materiais'

const ATIVIDADE: Atividade = {
  id: 't1',
  titulo: 'Consertar a cerca',
  descricao: null,
  prioridade: 'media',
  prazo: null,
  status: 'pendente',
  motivoCancelamento: null,
  responsavel: null,
  animal: null,
  criadaPor: null,
  criadaEm: '2026-11-30T10:00:00Z',
}

const material = (id: string, nome: string, saldo: number | null): Material => ({
  id,
  itemId: saldo === null ? null : 'i1',
  nome,
  quantidade: 50,
  unidade: 'm',
  unidadeId: null,
  saldo,
  comprado: false,
  criadoPor: null,
})

describe('selo "Falta material"', () => {
  it('abre o pop-up com o que falta e fecha', async () => {
    render(
      <MemoryRouter>
        <CartaoAtividade
          atividade={ATIVIDADE}
          materiaisFaltando={[material('m1', 'Arame', 30), material('m2', 'Grampos', null)]}
        />
      </MemoryRouter>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /Falta material \(2\)/ }))
    const janela = screen.getByRole('dialog', { name: 'Falta material' })
    expect(janela).toHaveTextContent('Arame')
    expect(janela).toHaveTextContent('No estoque: 30 m')
    expect(janela).toHaveTextContent('Grampos')
    expect(screen.getByRole('link', { name: /Abrir atividade/ })).toHaveAttribute('href', '/atividades/t1')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('não aparece em atividade concluída', () => {
    render(
      <MemoryRouter>
        <CartaoAtividade
          atividade={{ ...ATIVIDADE, status: 'concluida' }}
          materiaisFaltando={[material('m1', 'Arame', 30)]}
        />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('button', { name: /Falta material/ })).not.toBeInTheDocument()
  })
})
