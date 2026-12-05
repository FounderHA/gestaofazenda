import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PuxarParaAtualizar } from './PuxarParaAtualizar'

function puxar(ate: number, x = 100) {
  fireEvent.touchStart(window, { touches: [{ clientX: 100, clientY: 100 }] })
  fireEvent.touchMove(window, { touches: [{ clientX: x, clientY: 100 + ate }] })
}

describe('puxar para atualizar', () => {
  it('puxando bastante no topo e soltando, atualiza', () => {
    const aoAtualizar = vi.fn()
    render(<PuxarParaAtualizar aoAtualizar={aoAtualizar}>conteúdo</PuxarParaAtualizar>)
    act(() => puxar(200))
    expect(screen.getByRole('status')).toHaveTextContent('Solte para atualizar')
    act(() => {
      fireEvent.touchEnd(window)
    })
    expect(aoAtualizar).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('Atualizando…')
  })

  it('puxando pouco, não atualiza', () => {
    const aoAtualizar = vi.fn()
    render(<PuxarParaAtualizar aoAtualizar={aoAtualizar}>conteúdo</PuxarParaAtualizar>)
    act(() => puxar(60))
    act(() => {
      fireEvent.touchEnd(window)
    })
    expect(aoAtualizar).not.toHaveBeenCalled()
  })

  it('arrastar para o lado (abas, gráficos) não atualiza', () => {
    const aoAtualizar = vi.fn()
    render(<PuxarParaAtualizar aoAtualizar={aoAtualizar}>conteúdo</PuxarParaAtualizar>)
    act(() => puxar(150, 400))
    act(() => {
      fireEvent.touchEnd(window)
    })
    expect(aoAtualizar).not.toHaveBeenCalled()
  })

  it('com a tela rolada para baixo, não atualiza', () => {
    const aoAtualizar = vi.fn()
    render(<PuxarParaAtualizar aoAtualizar={aoAtualizar}>conteúdo</PuxarParaAtualizar>)
    Object.defineProperty(window, 'scrollY', { value: 300, configurable: true })
    act(() => puxar(200))
    act(() => {
      fireEvent.touchEnd(window)
    })
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    expect(aoAtualizar).not.toHaveBeenCalled()
  })
})
