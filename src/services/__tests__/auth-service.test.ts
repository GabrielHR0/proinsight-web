import { describe, it, expect, vi, beforeEach } from 'vitest'
import { authService } from '@/services/auth-service'
import { api } from '@/lib/api'

vi.mock('@/lib/api', () => ({
  api: {
    post: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
  },
}))

describe('authService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('login calls POST /auth/login with data', async () => {
    const mockResponse = { data: { token: 'jwt', refreshToken: 'refresh' } }
    vi.mocked(api.post).mockResolvedValue(mockResponse as never)

    const result = await authService.login({ login: 'test@test.com', password: '123' })

    expect(api.post).toHaveBeenCalledWith('/auth/login', { login: 'test@test.com', password: '123' })
    expect(result).toBe(mockResponse)
  })

  it('register calls POST /auth/register with required cpf, stripping confirmPassword and blank cref', async () => {
    const mockResponse = { data: { token: 'jwt', refreshToken: 'refresh' } }
    vi.mocked(api.post).mockResolvedValue(mockResponse as never)

    await authService.register({
      email: 'test@test.com',
      password: '12345678',
      userName: 'joao',
      confirmPassword: '12345678',
      cref: '   ',
      cpf: '52998224725',
    })

    expect(api.post).toHaveBeenCalledWith('/auth/register', {
      email: 'test@test.com',
      password: '12345678',
      userName: 'joao',
      cpf: '52998224725',
    })
  })

  it('register includes non-empty cref and cpf', async () => {
    const mockResponse = { data: { token: 'jwt', refreshToken: 'refresh' } }
    vi.mocked(api.post).mockResolvedValue(mockResponse as never)

    await authService.register({
      email: 'test@test.com',
      password: '12345678',
      userName: 'joao',
      confirmPassword: '12345678',
      cref: 'CREF-123',
      cpf: '52998224725',
    })

    expect(api.post).toHaveBeenCalledWith('/auth/register', {
      email: 'test@test.com',
      password: '12345678',
      userName: 'joao',
      cref: 'CREF-123',
      cpf: '52998224725',
    })
  })

  it('refresh calls POST /auth/refresh with refreshToken', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never)

    await authService.refresh('my-refresh-token')

    expect(api.post).toHaveBeenCalledWith('/auth/refresh', { refreshToken: 'my-refresh-token' })
  })

  it('logout calls POST /auth/logout', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: null } as never)

    await authService.logout()

    expect(api.post).toHaveBeenCalledWith('/auth/logout')
  })

  it('changePassword calls PUT /auth/me/password', async () => {
    vi.mocked(api.put).mockResolvedValue({ data: null } as never)

    await authService.changePassword('old-password', 'new-password-123')

    expect(api.put).toHaveBeenCalledWith('/auth/me/password', {
      currentPassword: 'old-password',
      newPassword: 'new-password-123',
    })
  })

  it('getMe calls GET /auth/me and normalizes userId to id', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        userId: '123',
        userName: 'joao',
        email: 'joao@test.com',
        academiaPermissoes: { t1: ['CLIENTES_LER'] },
        academiaIds: ['t1'],
        cref: 'CREF-1',
        cpf: null,
      },
    } as never)

    const result = await authService.getMe()

    expect(api.get).toHaveBeenCalledWith('/auth/me')
    expect(result.data).toEqual({
      id: '123',
      userName: 'joao',
      email: 'joao@test.com',
      academiaPermissoes: { t1: ['CLIENTES_LER'] },
      academiaIds: ['t1'],
      cref: 'CREF-1',
      cpf: null,
    })
  })

  it('updateProfile calls PATCH /auth/me and normalizes MeResponse', async () => {
    vi.mocked(api.patch).mockResolvedValue({
      data: {
        userId: '123',
        userName: 'João Atualizado',
        email: 'joao@test.com',
        academiaPermissoes: {},
        academiaIds: [],
        cref: '012345-G/SP',
        cpf: '11122233344',
      },
    } as never)

    const result = await authService.updateProfile({
      userName: 'João Atualizado',
      cref: '012345-G/SP',
      cpf: '11122233344',
    })

    expect(api.patch).toHaveBeenCalledWith('/auth/me', {
      userName: 'João Atualizado',
      cref: '012345-G/SP',
      cpf: '11122233344',
    })
    expect(result.data.id).toBe('123')
    expect(result.data.cref).toBe('012345-G/SP')
  })
})
