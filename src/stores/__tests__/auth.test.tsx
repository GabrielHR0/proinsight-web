import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from '@/stores/auth'
import { authService } from '@/services/auth-service'
import { tokenStorage } from '@/lib/token'
import { isExploreFirstDismissed, setExploreFirstDismissed } from '@/lib/onboarding-storage'

vi.mock('@/services/auth-service', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    getMe: vi.fn(),
  },
}))

function createWrapper() {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <AuthProvider>{children}</AuthProvider>
  }
}

describe('AuthProvider + useAuth', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('starts unauthenticated when no token', () => {
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    expect(result.current.isAuthenticated).toBe(false)
    expect(result.current.user).toBeNull()
    expect(result.current.activeAcademiaId).toBeNull()
  })

  it('login stores token, sets user, and initializes activeAcademiaId', async () => {
    const mockToken = createMockJwt({
      userId: 'user-123',
      userName: 'joao',
      sub: 'joao@test.com',
      academiaIds: ['acad-1'],
      academiaPermissoes: { 'acad-1': ['CLIENTES_CRIAR'] },
    })

    vi.mocked(authService.login).mockResolvedValue({
      data: {
        token: mockToken,
        refreshToken: 'refresh-123',
        tokenType: 'Bearer',
        expiresIn: 86400,
        userId: 'user-123',
        userName: 'joao',
        email: 'joao@test.com',
        academiaPermissoes: { 'acad-1': ['CLIENTES_CRIAR'] },
      },
    } as never)

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.login({ login: 'joao@test.com', password: '123' })
    })

    expect(result.current.isAuthenticated).toBe(true)
    expect(result.current.user?.id).toBe('user-123')
    expect(result.current.user?.userName).toBe('joao')
    expect(result.current.activeAcademiaId).toBe('acad-1')
    expect(localStorage.getItem('proinsight_academia_id')).toBe('acad-1')
    expect(tokenStorage.getToken()).toBe(mockToken)
  })

  it('logout clears token, user, activeAcademiaId, and explore-first flag', async () => {
    const mockToken = createMockJwt({
      userId: 'user-123',
      userName: 'joao',
      sub: 'joao@test.com',
      academiaIds: ['acad-1'],
      academiaPermissoes: { 'acad-1': ['CLIENTES_LER'] },
    })

    tokenStorage.set(mockToken, 'refresh-123')
    setExploreFirstDismissed('user-123')

    vi.mocked(authService.logout).mockResolvedValue({ data: null } as never)

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    expect(result.current.isAuthenticated).toBe(true)
    expect(result.current.activeAcademiaId).toBe('acad-1')

    await act(async () => {
      await result.current.logout()
    })

    expect(result.current.isAuthenticated).toBe(false)
    expect(result.current.user).toBeNull()
    expect(result.current.activeAcademiaId).toBeNull()
    expect(localStorage.getItem('proinsight_academia_id')).toBeNull()
    expect(isExploreFirstDismissed('user-123')).toBe(false)
    expect(tokenStorage.getToken()).toBeNull()
  })

  it('logout clears state even if API call fails', async () => {
    const mockToken = createMockJwt({
      userId: 'user-123',
      userName: 'joao',
      sub: 'joao@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })

    tokenStorage.set(mockToken, 'refresh-123')

    vi.mocked(authService.logout).mockRejectedValue(new Error('Network error'))

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.logout()
    })

    expect(result.current.isAuthenticated).toBe(false)
    expect(result.current.activeAcademiaId).toBeNull()
    expect(tokenStorage.getToken()).toBeNull()
  })

  it('starts authenticated when valid token in localStorage and self-heals tampered academiaId', () => {
    const mockToken = createMockJwt({
      userId: 'user-456',
      userName: 'maria',
      sub: 'maria@test.com',
      academiaIds: ['acad-2'],
      academiaPermissoes: {},
    })

    tokenStorage.set(mockToken, 'refresh-456')
    localStorage.setItem('proinsight_academia_id', 'invalid_tampered_id')

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    expect(result.current.isAuthenticated).toBe(true)
    expect(result.current.user?.id).toBe('user-456')
    expect(result.current.user?.userName).toBe('maria')
    expect(result.current.activeAcademiaId).toBe('acad-2')
    expect(localStorage.getItem('proinsight_academia_id')).toBe('acad-2')
  })

  it('never sets proinsight_academia_id when user has 0 tenants', () => {
    const mockToken = createMockJwt({
      userId: 'user-0',
      userName: 'novo',
      sub: 'novo@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })

    tokenStorage.set(mockToken, 'refresh-0')
    localStorage.setItem('proinsight_academia_id', 'tampered')

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    expect(result.current.activeAcademiaId).toBeNull()
    expect(localStorage.getItem('proinsight_academia_id')).toBeNull()
  })

  it('clears invalid token from localStorage on init', () => {
    tokenStorage.set('invalid-token', 'refresh')

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    expect(result.current.isAuthenticated).toBe(false)
    expect(tokenStorage.getToken()).toBeNull()
  })

  it('throws when used outside AuthProvider', () => {
    expect(() => {
      renderHook(() => useAuth())
    }).toThrow('useAuth deve ser usado dentro de AuthProvider')
  })

  it('switchAcademia updates reactive state, localStorage, and invalidates queries', () => {
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const mockToken = createMockJwt({
      userId: 'user-multi',
      userName: 'multi',
      sub: 'multi@test.com',
      academiaIds: ['acad-1', 'acad-2'],
      academiaPermissoes: { 'acad-1': ['CLIENTES_LER'], 'acad-2': ['ACADEMIAS_ATUALIZAR'] },
    })
    tokenStorage.set(mockToken, 'refresh-multi')

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          <AuthProvider>{children}</AuthProvider>
        </QueryClientProvider>
      ),
    })

    expect(result.current.activeAcademiaId).toBe('acad-1')

    act(() => {
      result.current.switchAcademia('acad-2')
    })

    expect(result.current.activeAcademiaId).toBe('acad-2')
    expect(localStorage.getItem('proinsight_academia_id')).toBe('acad-2')
    expect(invalidateSpy).toHaveBeenCalled()
  })

  it('applyAuthSession sets preferredAcademiaId, clears explore-first flag, and updates user', () => {
    const tenantlessToken = createMockJwt({
      userId: 'user-onboard',
      userName: 'onboard',
      sub: 'onboard@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })
    tokenStorage.set(tenantlessToken, 'refresh-old')
    setExploreFirstDismissed('user-onboard')

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })
    expect(result.current.activeAcademiaId).toBeNull()

    const onboardedToken = createMockJwt({
      userId: 'user-onboard',
      userName: 'onboard',
      sub: 'onboard@test.com',
      academiaIds: ['t-1', 't-2'],
      academiaPermissoes: { 't-1': ['CLIENTES_LER'], 't-2': ['ACADEMIAS_ATUALIZAR'] },
    })

    act(() => {
      result.current.applyAuthSession(
        {
          token: onboardedToken,
          refreshToken: 'refresh-new',
          tokenType: 'Bearer',
          expiresIn: 3600,
          userId: 'user-onboard',
          userName: 'onboard',
          email: 'onboard@test.com',
          academiaPermissoes: { 't-1': ['CLIENTES_LER'], 't-2': ['ACADEMIAS_ATUALIZAR'] },
        },
        't-2',
      )
    })

    expect(result.current.activeAcademiaId).toBe('t-2')
    expect(localStorage.getItem('proinsight_academia_id')).toBe('t-2')
    expect(isExploreFirstDismissed('user-onboard')).toBe(false)
    expect(tokenStorage.getRefreshToken()).toBe('refresh-new')
  })

  it('refreshSession calls authService.refresh and updates session', async () => {
    const initialToken = createMockJwt({
      userId: 'user-ref',
      userName: 'ref',
      sub: 'ref@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })
    const refreshedToken = createMockJwt({
      userId: 'user-ref',
      userName: 'ref',
      sub: 'ref@test.com',
      academiaIds: ['t-new'],
      academiaPermissoes: { 't-new': ['CLIENTES_LER'] },
    })
    tokenStorage.set(initialToken, 'refresh-token-1')

    vi.mocked(authService.refresh).mockResolvedValue({
      data: {
        token: refreshedToken,
        refreshToken: 'refresh-token-2',
        tokenType: 'Bearer',
        expiresIn: 3600,
        userId: 'user-ref',
        userName: 'ref',
        email: 'ref@test.com',
        academiaPermissoes: { 't-new': ['CLIENTES_LER'] },
      },
    } as never)

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.refreshSession()
    })

    expect(authService.refresh).toHaveBeenCalledWith('refresh-token-1')
    expect(result.current.activeAcademiaId).toBe('t-new')
    expect(tokenStorage.getRefreshToken()).toBe('refresh-token-2')
  })
})

function createMockJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = btoa(
    JSON.stringify({ ...payload, iat: Date.now() / 1000, exp: Date.now() / 1000 + 86400 }),
  )
  const signature = btoa('fake-signature')
  return `${header}.${body}.${signature}`
}
