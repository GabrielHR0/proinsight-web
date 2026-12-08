import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HubPage } from '@/features/avaliacoes/components/hub-page'
import { protocoloService } from '@/services/protocolo-service'
import type { ProtocoloResumo } from '@/types/protocolo'

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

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
    favoritar: vi.fn(),
    desfavoritar: vi.fn(),
  },
}))

function renderHubPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HubPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('HubPage', () => {
  const favProtocolo: ProtocoloResumo = {
    id: 'prot-vo2-fav',
    nome: 'Bruce Esteira',
    categoria: 'VO2_MAX',
    padrao: true,
    protocolo: 'BRUCE',
    descricao: 'Protocolo incremental em esteira para VO2 máx',
    unidadeMedida: 'mL/kg/min',
  }

  const otherProtocolo: ProtocoloResumo = {
    id: 'prot-vo2-outro',
    nome: 'Cooper 12 minutos',
    categoria: 'VO2_MAX',
    padrao: false,
    protocolo: 'COOPER',
    descricao: 'corrida contínua de 12 minutos em pista',
    unidadeMedida: 'mL/kg/min',
  }

  const bioProtocolo: ProtocoloResumo = {
    id: 'protocolo_bioimpedancia',
    nome: 'Bioimpedância Tetrapolar',
    categoria: 'COMPOSICAO_CORPORAL',
    padrao: false,
    protocolo: 'BIOIMPEDANCIA',
    descricao: 'Avaliação segmentar de massa magra e gordura',
    unidadeMedida: '%',
  }

  beforeEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()

    vi.mocked(protocoloService.getHub).mockResolvedValue({
      favoritos: [favProtocolo],
      porCategoria: {
        VO2_MAX: [favProtocolo, otherProtocolo],
        COMPOSICAO_CORPORAL: [bioProtocolo],
      },
    })
    vi.mocked(protocoloService.favoritar).mockResolvedValue(undefined)
    vi.mocked(protocoloService.desfavoritar).mockResolvedValue(undefined)
  })

  it('renderiza sem DOM nesting (<button> dentro de <button>), exibe Composição corporal e remove capitalize da descrição', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = renderHubPage()

    expect(await screen.findByText('Cooper 12 minutos')).toBeInTheDocument()
    expect(container.querySelector('button button')).toBeNull()

    const nestingWarnings = consoleErrorSpy.mock.calls.filter((args) =>
      args.some((arg) => String(arg).toLowerCase().includes('cannot be a descendant')),
    )
    expect(nestingWarnings).toHaveLength(0)

    expect(screen.getByRole('heading', { name: 'Composição corporal' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Sem categoria' })).not.toBeInTheDocument()

    expect(screen.getByText(otherProtocolo.descricao!)).not.toHaveClass('capitalize')
  })

  it('isola clique no card (navegação) do clique na estrela (favoritar/desfavoritar)', async () => {
    const user = userEvent.setup()
    renderHubPage()

    await screen.findByText('Cooper 12 minutos')

    await user.click(screen.getByRole('button', { name: /^cooper 12 minutos/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/avaliacoes/protocolo/prot-vo2-outro')
    expect(protocoloService.favoritar).not.toHaveBeenCalled()

    mockNavigate.mockClear()

    await user.click(screen.getByRole('button', { name: 'Favoritar Cooper 12 minutos' }))
    expect(protocoloService.favoritar).toHaveBeenCalledWith('user-1', 'prot-vo2-outro')
    expect(mockNavigate).not.toHaveBeenCalled()

    const unfavButtons = screen.getAllByRole('button', { name: 'Desfavoritar Bruce Esteira' })
    await user.click(unfavButtons[0])
    expect(protocoloService.desfavoritar).toHaveBeenCalledWith('user-1', 'prot-vo2-fav')
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('encontra protocolo COMPOSICAO_CORPORAL ao buscar "composicao" sem acento', async () => {
    const user = userEvent.setup()
    renderHubPage()

    expect(await screen.findByText('Bioimpedância Tetrapolar')).toBeInTheDocument()

    await user.type(screen.getByPlaceholderText('Buscar protocolos...'), 'composicao')
    expect(screen.getByText('Bioimpedância Tetrapolar')).toBeInTheDocument()
    expect(screen.queryByText('Cooper 12 minutos')).not.toBeInTheDocument()
  })

  it('mantém busca visível e exibe mensagem de nenhum protocolo encontrado quando filtro não casa', async () => {
    const user = userEvent.setup()
    renderHubPage()

    expect(await screen.findByText('Cooper 12 minutos')).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText('Buscar protocolos...')
    await user.type(searchInput, 'zzzz_inexistente')
    expect(searchInput).toBeInTheDocument()
    expect(screen.getByText(/nenhum protocolo encontrado para/i)).toBeInTheDocument()
  })
})
