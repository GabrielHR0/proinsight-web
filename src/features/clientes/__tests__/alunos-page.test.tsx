import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AlunosPage } from '@/features/clientes/components/alunos-page'
import { clienteService } from '@/services/cliente-service'

vi.mock('@/services/cliente-service', () => ({
  clienteService: {
    listarTodos: vi.fn(),
  },
}))

function renderAlunosPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AlunosPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AlunosPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(clienteService.listarTodos).mockResolvedValue([
      {
        id: 'c1',
        fullName: 'carlos antunes',
        email: 'carlos.antunes@email.com',
        phone: '11999999999',
        cpf: '12345678900',
        ativo: true,
      },
    ])
  })

  it('exibe e-mail do aluno com capitalização original (sem classe capitalize) e mantém capitalize no nome', async () => {
    renderAlunosPage()

    const emailEl = await screen.findByText('carlos.antunes@email.com')
    const nameEl = screen.getByText('carlos antunes')

    expect(emailEl).not.toHaveClass('capitalize')
    expect(nameEl).toHaveClass('capitalize')
  })
})
