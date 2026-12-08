import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RegisterPage } from '@/features/auth/register-page'
import { AuthProvider } from '@/stores/auth'
import { authService } from '@/services/auth-service'

vi.mock('@/services/auth-service', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    getMe: vi.fn(),
  },
}))

function createMockJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = btoa(
    JSON.stringify({ ...payload, iat: Date.now() / 1000, exp: Date.now() / 1000 + 86400 }),
  )
  const signature = btoa('fake-signature')
  return `${header}.${body}.${signature}`
}

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/register']}>
          <Routes>
            <Route path="/register" element={ui} />
            <Route path="/onboarding" element={<div>Onboarding Destination</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('RegisterPage', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('renders simplified registration fields without Profissional/Academia tabs', () => {
    renderWithProviders(<RegisterPage />)

    expect(screen.getByLabelText(/nome/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/e-mail/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^senha$/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/confirmar senha/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/cref/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/cpf/i)).toBeInTheDocument()
    expect(screen.getByText('Verificação de segurança')).toBeInTheDocument()

    expect(screen.queryByRole('button', { name: /^profissional$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^academia$/i })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/nome da academia/i)).not.toBeInTheDocument()
  })

  it('renders submit button Criar Conta and link to login', () => {
    renderWithProviders(<RegisterPage />)

    expect(screen.getByRole('button', { name: /criar conta/i })).toBeInTheDocument()
    expect(screen.getByText(/já tem conta/i)).toBeInTheDocument()
  })

  it('blocks empty submit via Zod with zero API calls', async () => {
    const user = userEvent.setup()
    renderWithProviders(<RegisterPage />)

    await user.click(screen.getByRole('button', { name: /criar conta/i }))

    expect(screen.getByText(/e-mail inválido/i)).toBeInTheDocument()
    expect(screen.getByText(/mínimo de 2 caracteres/i)).toBeInTheDocument()
    expect(screen.getByText(/mínimo de 8 caracteres/i)).toBeInTheDocument()
    expect(screen.getByText('CPF é obrigatório')).toBeInTheDocument()
    expect(authService.register).not.toHaveBeenCalled()
  })

  it('blocks short password and mismatched confirmPassword without calling API', async () => {
    const user = userEvent.setup()
    renderWithProviders(<RegisterPage />)

    await user.type(screen.getByLabelText(/nome/i), 'Maria Clara')
    await user.type(screen.getByLabelText(/e-mail/i), 'maria@test.com')
    await user.type(screen.getByLabelText(/^senha$/i), 'short')
    await user.type(screen.getByLabelText(/confirmar senha/i), 'other')
    await user.click(screen.getByRole('button', { name: /criar conta/i }))

    expect(screen.getByText(/mínimo de 8 caracteres/i)).toBeInTheDocument()
    expect(screen.getByText(/senhas não conferem/i)).toBeInTheDocument()
    expect(authService.register).not.toHaveBeenCalled()
  })

  it('submits registration with required CPF and empty CREF, navigating to /onboarding', async () => {
    const user = userEvent.setup()
    const token = createMockJwt({
      userId: 'user-new',
      userName: 'Maria Clara',
      sub: 'maria@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })
    vi.mocked(authService.register).mockResolvedValue({
      data: {
        token,
        refreshToken: 'refresh-new',
        tokenType: 'Bearer',
        expiresIn: 3600,
        userId: 'user-new',
        userName: 'Maria Clara',
        email: 'maria@test.com',
        academiaPermissoes: {},
      },
    } as never)

    renderWithProviders(<RegisterPage />)

    await user.type(screen.getByLabelText(/nome/i), 'Maria Clara')
    await user.type(screen.getByLabelText(/e-mail/i), 'maria@test.com')
    await user.type(screen.getByLabelText(/cpf/i), '52998224725')
    await user.type(screen.getByLabelText(/^senha$/i), 'Senha1234!')
    await user.type(screen.getByLabelText(/confirmar senha/i), 'Senha1234!')
    await user.click(screen.getByRole('button', { name: /criar conta/i }))

    await waitFor(() => {
      expect(authService.register).toHaveBeenCalledWith({
        userName: 'Maria Clara',
        email: 'maria@test.com',
        password: 'Senha1234!',
        confirmPassword: 'Senha1234!',
        cref: '',
        cpf: '52998224725',
      })
      expect(screen.getByText('Onboarding Destination')).toBeInTheDocument()
    })
    expect(localStorage.getItem('proinsight_academia_id')).toBeNull()
  })
})
