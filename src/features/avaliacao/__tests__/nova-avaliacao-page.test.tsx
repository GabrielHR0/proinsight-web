import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NovaAvaliacaoPage } from '@/features/avaliacao/components/nova-avaliacao-page'
import { clienteService } from '@/services/cliente-service'
import { protocoloService } from '@/services/protocolo-service'

vi.mock('@/stores/auth', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'pro@proinsight.com', userName: 'Pro', role: 'USER', permissoes: [] },
    isAuthenticated: true,
    isLoading: false,
  }),
}))

vi.mock('@/services/cliente-service', () => ({
  clienteService: {
    listarTodos: vi.fn(),
  },
}))

vi.mock('@/services/protocolo-service', () => ({
  protocoloService: {
    listarTodos: vi.fn(),
    getHub: vi.fn(),
  },
}))

function renderNovaAvaliacao() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <NovaAvaliacaoPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('NovaAvaliacaoPage — COMPOSICAO_CORPORAL', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(clienteService.listarTodos).mockResolvedValue([
      {
        id: 'cliente-1',
        fullName: 'Carlos Antunes',
        email: 'carlos.antunes@email.com',
        phone: '11999999999',
        cpf: '12345678900',
        ativo: true,
      },
    ])

    const protocolos = [
      {
        id: 'protocolo_vo2max_esteira_incremental',
        nome: 'Esteira Incremental VO2',
        categoria: 'VO2_MAX',
        padrao: true,
        protocolo: 'VO2_MAX',
        descricao: 'Protocolo recomendado de VO2',
        unidadeMedida: 'mL/kg/min',
      },
      {
        id: 'protocolo_pollock_7dobras',
        nome: 'Pollock 7 Dobras',
        categoria: 'COMPOSICAO_CORPORAL',
        padrao: false,
        protocolo: 'POLLOCK_7',
        descricao: 'Dobras cutâneas de Pollock',
        unidadeMedida: '%',
      },
      {
        id: 'protocolo_imc_padrao',
        nome: 'Cálculo de IMC',
        categoria: 'IMC',
        padrao: false,
        protocolo: 'IMC',
        descricao: 'Índice de massa corporal',
        unidadeMedida: 'kg/m²',
      },
      {
        id: 'protocolo_bioimpedancia_legada',
        nome: 'Bioimpedância Básica',
        categoria: 'BIOIMPEDANCIA',
        padrao: false,
        protocolo: 'BIOIMPEDANCIA',
        descricao: 'Avaliação por bioimpedância',
        unidadeMedida: '%',
      },
      {
        id: 'protocolo_forca_maxima',
        nome: 'Teste de Força 1RM',
        categoria: 'FORCA',
        padrao: false,
        protocolo: 'FORCA',
        descricao: 'Carga máxima',
        unidadeMedida: 'kg',
      },
    ]

    vi.mocked(protocoloService.listarTodos).mockResolvedValue(protocolos)
    vi.mocked(protocoloService.getHub).mockResolvedValue({
      favoritos: [],
      porCategoria: {},
    })
  })

  it('mapeia COMPOSICAO_CORPORAL para Composição corporal, agrupa no filtro Corpóreos e encontra pela busca', async () => {
    const user = userEvent.setup()
    renderNovaAvaliacao()

    await user.click(await screen.findByText('Carlos Antunes'))

    expect(await screen.findByText('Pollock 7 Dobras')).toBeInTheDocument()
    expect(screen.queryByText('COMPOSICAO_CORPORAL')).not.toBeInTheDocument()
    expect(screen.getAllByText('Composição corporal').length).toBeGreaterThanOrEqual(3)

    await user.click(screen.getByRole('button', { name: 'Corpóreos' }))
    expect(screen.getByText('Pollock 7 Dobras')).toBeInTheDocument()
    expect(screen.getByText('Cálculo de IMC')).toBeInTheDocument()
    expect(screen.getByText('Bioimpedância Básica')).toBeInTheDocument()
    expect(screen.queryByText('Teste de Força 1RM')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Todos' }))
    await user.type(screen.getByPlaceholderText('Buscar avaliação...'), 'composição')
    expect(screen.getByText('Pollock 7 Dobras')).toBeInTheDocument()
    expect(screen.queryByText('Teste de Força 1RM')).not.toBeInTheDocument()
  })

  it('encontra protocolo COMPOSICAO_CORPORAL ao buscar "composicao" sem acento', async () => {
    const user = userEvent.setup()
    renderNovaAvaliacao()

    await user.click(await screen.findByText('Carlos Antunes'))
    expect(await screen.findByText('Pollock 7 Dobras')).toBeInTheDocument()

    await user.type(screen.getByPlaceholderText('Buscar avaliação...'), 'composicao')
    expect(screen.getByText('Pollock 7 Dobras')).toBeInTheDocument()
    expect(screen.queryByText('Teste de Força 1RM')).not.toBeInTheDocument()
  })
})
