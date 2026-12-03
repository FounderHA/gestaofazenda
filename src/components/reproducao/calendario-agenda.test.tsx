import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CalendarioAgenda } from '@/components/reproducao/CalendarioAgenda'
import type { ItemCalendario } from '@/lib/lotes'

const item = (x: Partial<ItemCalendario>): ItemCalendario => ({
  passoId: 'p',
  loteId: 'l1',
  loteNome: 'IATF 01/12/2026',
  dia: 0,
  nome: 'Passo',
  tipo: 'passo',
  data: '2026-12-10',
  feitoEm: null,
  vacas: 5,
  ...x,
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 10, 9))
})
afterEach(() => vi.useRealTimers())

function abrir(itens: ItemCalendario[]) {
  render(
    <MemoryRouter>
      <CalendarioAgenda itens={itens} />
    </MemoryRouter>,
  )
}

describe('calendário da agenda', () => {
  it('abre no dia de hoje com o que fazer', () => {
    abrir([item({ passoId: 'a', dia: 9, nome: 'Retirar implante' })])
    expect(screen.getByText('Dezembro de 2026')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Hoje, quinta, 10 de dezembro/ })).toBeInTheDocument()
    const link = screen.getByRole('link', { name: /Retirar implante/ })
    expect(link).toHaveAttribute('href', '/reproducao/lotes/l1')
    expect(within(link).getByText('IATF 01/12/2026 · 5 vacas')).toBeInTheDocument()
  })

  it('tocar em outro dia mostra os passos dele', async () => {
    const user = userEvent.setup()
    abrir([item({ passoId: 'b', dia: 11, nome: 'Inseminação (IATF)', tipo: 'iatf', data: '2026-12-12' })])
    expect(screen.getByText('Nada marcado para este dia.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /sábado, 12 de dezembro, 1 passo/ }))
    expect(screen.getByRole('link', { name: /Inseminação \(IATF\)/ })).toBeInTheDocument()
  })

  it('avisa dos passos atrasados', () => {
    abrir([item({ passoId: 'c', nome: 'Colocar implante', data: '2026-12-08' })])
    expect(screen.getByText('1 passo atrasado')).toBeInTheDocument()
  })

  it('troca de mês', async () => {
    const user = userEvent.setup()
    abrir([])
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(screen.getByText('Janeiro de 2027')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Voltar para hoje' }))
    expect(screen.getByText('Dezembro de 2026')).toBeInTheDocument()
  })
})
