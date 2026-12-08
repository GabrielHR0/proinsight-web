import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CategoriesPage } from '@/features/categories'
import { protocoloService } from '@/services/protocolo-service'
import type { ProtocoloResumo } from '@/types/protocolo'

vi.mock('@/stores/auth', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'pro@proinsight.com', userName: 'Pro', role: 'USER', permissoes: [] },
    isAuthenticated: true,
    isLoading: false,
  }),
}))

vi.mock('@/services/protocolo-service', () => ({
  protocoloService: {
    getHub: vi.fn(),
  },
}))

function renderCategoriesPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CategoriesPage — COMPOSICAO_CORPORAL', () => {
  const composicaoProtocolo: ProtocoloResumo = {
    id: 'protocolo_pollock_7dobras',
    nome: 'Pollock 7 Dobras',
    categoria: 'COMPOSICAO_CORPORAL',
    padrao: false,
    protocolo: 'POLLOCK_7',
    descricao: 'Dobras cutâneas de Pollock',
    unidadeMedida: '%',
  }

  const vo2Protocolo: ProtocoloResumo = {
    id: 'prot-vo2-outro',
    nome: 'Cooper 12 minutos',
    categoria: 'VO2_MAX',
    padrao: false,
    protocolo: 'COOPER',
    descricao: 'Corrida contínua de 12 minutos em pista',
    unidadeMedida: 'mL/kg/min',
  }

  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(protocoloService.getHub).mockResolvedValue({
      favoritos: [],
      porCategoria: {
        COMPOSICAO_CORPORAL: [composicaoProtocolo],
        VO2_MAX: [vo2Protocolo],
      },
    })
  })

  it('renderiza Composição corporal e encontra pela busca com ou sem acento no rótulo da categoria', async () => {
    const user = userEvent.setup()
    renderCategoriesPage()

    expect(await screen.findByRole('heading', { name: 'Composição corporal' })).toBeInTheDocument()
    expect(screen.getByText('Pollock 7 Dobras')).toBeInTheDocument()
    expect(screen.getByText('Cooper 12 minutos')).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText('Buscar protocolos...')

    await user.type(searchInput, 'composição')
    expect(screen.getByText('Pollock 7 Dobras')).toBeInTheDocument()
    expect(screen.queryByText('Cooper 12 minutos')).not.toBeInTheDocument()

    await user.clear(searchInput)
    await user.type(searchInput, 'composicao')
    expect(screen.getByText('Pollock 7 Dobras')).toBeInTheDocument()
    expect(screen.queryByText('Cooper 12 minutos')).not.toBeInTheDocument()
  })
})
