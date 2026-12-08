import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/stores/auth'
import { ProtectedRoute, PublicRoute, SplashOrHome } from '@/lib/router'
import { tokenStorage } from '@/lib/token'
import { setExploreFirstDismissed } from '@/lib/onboarding-storage'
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

vi.mock('@/components/layout/root-layout', () => ({
  RootLayout: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="root-layout">{children ?? <div>Layout Content</div>}</div>
  ),
}))

vi.mock('@/features/home', () => ({
  HomePage: () => <div>Home Page Content</div>,
}))

function createMockJwt(payload: Record<string, unknown>, expOffsetSec = 86400): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = btoa(
    JSON.stringify({ ...payload, iat: Date.now() / 1000, exp: Date.now() / 1000 + expOffsetSec }),
  )
  const signature = btoa('fake-signature')
  return `${header}.${body}.${signature}`
}

function TestProvider({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  )
}

describe('Router guards (ProtectedRoute, PublicRoute, SplashOrHome)', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    vi.mocked(authService.getMe).mockResolvedValue({
      data: {
        id: '123',
        userName: 'test',
        email: 'test@test.com',
        academiaIds: [],
        academiaPermissoes: {},
      },
    } as never)
  })

  it('ProtectedRoute redirects unauthenticated users to /login', () => {
    render(
      <TestProvider>
        <MemoryRouter initialEntries={['/avaliacoes']}>
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route
              path="/avaliacoes"
              element={
                <ProtectedRoute>
                  <div>Protected Content</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </TestProvider>,
    )

    expect(screen.getByText('Login Screen')).toBeInTheDocument()
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()
  })

  it('ProtectedRoute redirects 0-tenant user without Explore-First to /onboarding', () => {
    const token = createMockJwt({
      userId: 'u-0',
      userName: 'novo',
      sub: 'novo@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })
    tokenStorage.set(token, 'refresh')

    render(
      <TestProvider>
        <MemoryRouter initialEntries={['/avaliacoes']}>
          <Routes>
            <Route path="/onboarding" element={<div>Onboarding Screen</div>} />
            <Route
              path="/avaliacoes"
              element={
                <ProtectedRoute>
                  <div>Avaliacoes Content</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </TestProvider>,
    )

    expect(screen.getByText('Onboarding Screen')).toBeInTheDocument()
    expect(screen.queryByText('Avaliacoes Content')).not.toBeInTheDocument()
  })

  it('ProtectedRoute allows 0-tenant user WITH Explore-First flag to access /avaliacoes', () => {
    const token = createMockJwt({
      userId: 'u-explore',
      userName: 'explorador',
      sub: 'explorador@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })
    tokenStorage.set(token, 'refresh')
    setExploreFirstDismissed('u-explore')

    render(
      <TestProvider>
        <MemoryRouter initialEntries={['/avaliacoes']}>
          <Routes>
            <Route path="/onboarding" element={<div>Onboarding Screen</div>} />
            <Route
              path="/avaliacoes"
              element={
                <ProtectedRoute>
                  <div>Avaliacoes Content</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </TestProvider>,
    )

    expect(screen.getByText('Avaliacoes Content')).toBeInTheDocument()
  })

  it('ProtectedRoute and SplashOrHome allow SUPER_ADMIN with academiaIds: [] without redirecting to /onboarding', async () => {
    const token = createMockJwt({
      userId: 'super-1',
      userName: 'admin',
      sub: 'admin@proinsight.com',
      academiaIds: [],
      academiaPermissoes: { global: ['SUPER_ADMIN'] },
    })
    tokenStorage.set(token, 'refresh')

    render(
      <TestProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<SplashOrHome />} />
            <Route path="/onboarding" element={<div>Onboarding Screen</div>} />
          </Routes>
        </MemoryRouter>
      </TestProvider>,
    )

    expect(await screen.findByText('Home Page Content')).toBeInTheDocument()
    expect(screen.queryByText('Onboarding Screen')).not.toBeInTheDocument()
  })

  it('SplashOrHome redirects 0-tenant regular user without Explore-First to /onboarding', () => {
    const token = createMockJwt({
      userId: 'u-0',
      userName: 'novo',
      sub: 'novo@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })
    tokenStorage.set(token, 'refresh')

    render(
      <TestProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<SplashOrHome />} />
            <Route path="/onboarding" element={<div>Onboarding Screen</div>} />
          </Routes>
        </MemoryRouter>
      </TestProvider>,
    )

    expect(screen.getByText('Onboarding Screen')).toBeInTheDocument()
  })

  it('SplashOrHome renders skeleton instead of redirecting to /login while boot refresh is loading', () => {
    const expiredToken = createMockJwt(
      {
        userId: 'u-exp',
        userName: 'exp',
        sub: 'exp@test.com',
        academiaIds: ['t1'],
        academiaPermissoes: { t1: ['CLIENTES_LER'] },
      },
      -60,
    )
    tokenStorage.set(expiredToken, 'refresh-valid')
    vi.mocked(authService.refresh).mockReturnValue(new Promise(() => {}))

    render(
      <TestProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<SplashOrHome />} />
            <Route path="/login" element={<div>Login Screen</div>} />
          </Routes>
        </MemoryRouter>
      </TestProvider>,
    )

    expect(screen.queryByText('Login Screen')).not.toBeInTheDocument()
  })

  it('PublicRoute renders children when unauthenticated and redirects authenticated users to /', () => {
    const { unmount } = render(
      <TestProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<PublicRoute><div>Login Page</div></PublicRoute>} />
          </Routes>
        </MemoryRouter>
      </TestProvider>,
    )
    expect(screen.getByText('Login Page')).toBeInTheDocument()
    unmount()

    const token = createMockJwt({
      userId: '123',
      userName: 'test',
      sub: 'test@test.com',
      academiaIds: ['t1'],
      academiaPermissoes: { t1: ['CLIENTES_LER'] },
    })
    tokenStorage.set(token, 'refresh')

    render(
      <TestProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/" element={<div>Home Redirect Target</div>} />
            <Route path="/login" element={<PublicRoute><div>Login Page</div></PublicRoute>} />
          </Routes>
        </MemoryRouter>
      </TestProvider>,
    )

    expect(screen.getByText('Home Redirect Target')).toBeInTheDocument()
    expect(screen.queryByText('Login Page')).not.toBeInTheDocument()
  })

  it('PublicRoute redirects authenticated 0-tenant user straight to /onboarding', () => {
    const token = createMockJwt({
      userId: 'u-new',
      userName: 'novo',
      sub: 'novo@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })
    tokenStorage.set(token, 'refresh')

    render(
      <TestProvider>
        <MemoryRouter initialEntries={['/register']}>
          <Routes>
            <Route path="/" element={<div>Home Redirect Target</div>} />
            <Route path="/onboarding" element={<div>Onboarding Redirect Target</div>} />
            <Route path="/register" element={<PublicRoute><div>Register Page</div></PublicRoute>} />
          </Routes>
        </MemoryRouter>
      </TestProvider>,
    )

    expect(screen.getByText('Onboarding Redirect Target')).toBeInTheDocument()
    expect(screen.queryByText('Home Redirect Target')).not.toBeInTheDocument()
  })
})
