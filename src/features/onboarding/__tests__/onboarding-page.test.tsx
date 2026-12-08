import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/stores/auth'
import { OnboardingPage } from '@/features/onboarding/onboarding-page'
import { tenantService } from '@/services/tenant-service'
import { tokenStorage } from '@/lib/token'
import { isExploreFirstDismissed } from '@/lib/onboarding-storage'
import type { TenantResponse } from '@/types/tenant'

vi.mock('@/services/tenant-service', () => ({
  tenantService: {
    getMyTenants: vi.fn(),
    onboardingAcademia: vi.fn(),
    onboardingPersonal: vi.fn(),
    joinByInvite: vi.fn(),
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

function renderOnboarding() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/onboarding']}>
          <Routes>
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/" element={<div>Home Destination</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('OnboardingPage (4-option flow)', () => {
  let serverTenants: TenantResponse[] = []

  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    serverTenants = []

    const initialToken = createMockJwt({
      userId: 'user-onb',
      userName: 'Gabriel',
      sub: 'gabriel@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })
    tokenStorage.set(initialToken, 'refresh-init')
    vi.mocked(tenantService.getMyTenants).mockImplementation(async () => ({
      data: serverTenants,
    }) as never)
  })

  it('renders all 4 onboarding options without Continuar text on Explore First', () => {
    renderOnboarding()

    expect(screen.getByRole('button', { name: /criar academia \/ estúdio/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sou personal trainer autônomo/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /fui convidado \/ entrar em equipe/i })).toBeInTheDocument()

    const exploreBtn = screen.getByRole('button', { name: /explorar primeiro/i })
    expect(exploreBtn).toBeInTheDocument()
    expect(exploreBtn.textContent).not.toMatch(/continuar/i)
  })

  it('completes Option (a) Criar Academia, applies auth session, and navigates to /', async () => {
    const user = userEvent.setup()
    const newToken = createMockJwt({
      userId: 'user-onb',
      userName: 'Gabriel',
      sub: 'gabriel@test.com',
      academiaIds: ['acad-new'],
      academiaPermissoes: { 'acad-new': ['ACADEMIAS_ATUALIZAR', 'CLIENTES_LER'] },
    })

    const createdTenant: TenantResponse = {
      id: 'acad-new',
      type: 'ACADEMIA',
      name: 'Academia Força',
      slug: 'academia-forca',
      documentNumber: null,
      razaoSocial: null,
      ownerId: 'user-onb',
      active: true,
      activePlanKey: 'beta',
      members: [],
    }

    vi.mocked(tenantService.onboardingAcademia).mockImplementation(async () => {
      serverTenants = [createdTenant]
      return {
        data: {
          tenant: createdTenant,
          auth: {
            token: newToken,
            refreshToken: 'refresh-acad',
            tokenType: 'Bearer',
            expiresIn: 3600,
            userId: 'user-onb',
            userName: 'Gabriel',
            email: 'gabriel@test.com',
            academiaPermissoes: { 'acad-new': ['ACADEMIAS_ATUALIZAR', 'CLIENTES_LER'] },
          },
        },
      } as never
    })

    renderOnboarding()

    await user.click(screen.getByRole('button', { name: /criar academia \/ estúdio/i }))
    expect(screen.queryByRole('button', { name: /explorar primeiro/i })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(/nome da academia/i), 'Academia Força')
    await user.type(screen.getByLabelText(/cnpj/i), '11222333000181')
    await user.type(screen.getByLabelText(/endereço/i), 'Av. Principal, 100')
    await user.click(screen.getByRole('button', { name: /criar academia/i }))

    await waitFor(() => {
      expect(tenantService.onboardingAcademia).toHaveBeenCalledWith({
        name: 'Academia Força',
        documentNumber: '11222333000181',
        endereco: 'Av. Principal, 100',
      })
      expect(screen.getByText('Home Destination')).toBeInTheDocument()
    })
    expect(localStorage.getItem('proinsight_academia_id')).toBe('acad-new')
  })

  it('completes Option (b) Personal Trainer Autônomo and navigates to /', async () => {
    const user = userEvent.setup()
    const newToken = createMockJwt({
      userId: 'user-onb',
      userName: 'Gabriel',
      sub: 'gabriel@test.com',
      academiaIds: ['pers-1'],
      academiaPermissoes: { 'pers-1': ['CLIENTES_LER'] },
    })

    const createdTenant: TenantResponse = {
      id: 'pers-1',
      type: 'PERSONAL_AUTONOMO',
      name: 'Personal - Gabriel',
      slug: 'personal-gabriel',
      documentNumber: null,
      razaoSocial: null,
      ownerId: 'user-onb',
      active: true,
      activePlanKey: 'beta',
      members: [],
    }

    vi.mocked(tenantService.onboardingPersonal).mockImplementation(async () => {
      serverTenants = [createdTenant]
      return {
        data: {
          tenant: createdTenant,
          auth: {
            token: newToken,
            refreshToken: 'refresh-pers',
            tokenType: 'Bearer',
            expiresIn: 3600,
            userId: 'user-onb',
            userName: 'Gabriel',
            email: 'gabriel@test.com',
            academiaPermissoes: { 'pers-1': ['CLIENTES_LER'] },
          },
        },
      } as never
    })

    renderOnboarding()

    await user.click(screen.getByRole('button', { name: /sou personal trainer autônomo/i }))
    await user.type(screen.getByLabelText(/nome do espaço/i), 'Consultoria Gabriel')
    await user.click(screen.getByRole('button', { name: /criar espaço/i }))

    await waitFor(() => {
      expect(tenantService.onboardingPersonal).toHaveBeenCalledWith({ name: 'Consultoria Gabriel' })
      expect(screen.getByText('Home Destination')).toBeInTheDocument()
    })
    expect(localStorage.getItem('proinsight_academia_id')).toBe('pers-1')
  })

  it('handles Option (c) Invite error gracefully and completes valid join', async () => {
    const user = userEvent.setup()
    const newToken = createMockJwt({
      userId: 'user-onb',
      userName: 'Gabriel',
      sub: 'gabriel@test.com',
      academiaIds: ['acad-inv'],
      academiaPermissoes: { 'acad-inv': ['CLIENTES_LER'] },
    })

    const joinedTenant: TenantResponse = {
      id: 'acad-inv',
      type: 'ACADEMIA',
      name: 'Academia Equipe',
      slug: 'academia-equipe',
      documentNumber: null,
      razaoSocial: null,
      ownerId: 'owner-1',
      active: true,
      activePlanKey: 'beta',
      members: ['user-onb'],
    }

    vi.mocked(tenantService.joinByInvite)
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: { data: { detail: 'Convite expirado ou inválido.' } },
      })
      .mockImplementationOnce(async () => {
        serverTenants = [joinedTenant]
        return {
          data: {
            tenant: joinedTenant,
            auth: {
              token: newToken,
              refreshToken: 'refresh-inv',
              tokenType: 'Bearer',
              expiresIn: 3600,
              userId: 'user-onb',
              userName: 'Gabriel',
              email: 'gabriel@test.com',
              academiaPermissoes: { 'acad-inv': ['CLIENTES_LER'] },
            },
          },
        } as never
      })

    renderOnboarding()

    await user.click(screen.getByRole('button', { name: /fui convidado \/ entrar em equipe/i }))
    await user.type(screen.getByLabelText(/código do convite/i), 'badcode1')
    await user.click(screen.getByRole('button', { name: /entrar na equipe/i }))

    expect(await screen.findByText(/convite expirado ou inválido/i)).toBeInTheDocument()

    const codeInput = screen.getByLabelText(/código do convite/i)
    await user.clear(codeInput)
    await user.type(codeInput, 'ab12cd34')
    await user.click(screen.getByRole('button', { name: /entrar na equipe/i }))

    await waitFor(() => {
      expect(tenantService.joinByInvite).toHaveBeenLastCalledWith('AB12CD34')
      expect(screen.getByText('Home Destination')).toBeInTheDocument()
    })
    expect(localStorage.getItem('proinsight_academia_id')).toBe('acad-inv')
  })

  it('completes Option (d) Explorar Primeiro, persists user flag, clears academiaId, and navigates to /', async () => {
    const user = userEvent.setup()
    localStorage.setItem('proinsight_academia_id', 'stale')

    renderOnboarding()

    await user.click(screen.getByRole('button', { name: /explorar primeiro/i }))

    await waitFor(() => {
      expect(screen.getByText('Home Destination')).toBeInTheDocument()
    })
    expect(isExploreFirstDismissed('user-onb')).toBe(true)
    expect(localStorage.getItem('proinsight_academia_id')).toBeNull()
  })

  it('shows non-blocking Voltar para o sistema link when user already has tenants', async () => {
    serverTenants = [
      {
        id: 't-1',
        type: 'ACADEMIA',
        name: 'Minha Acad',
        slug: 'minha-acad',
        documentNumber: null,
        razaoSocial: null,
        ownerId: 'user-onb',
        active: true,
        activePlanKey: 'beta',
        members: [],
      },
    ]

    renderOnboarding()

    const backLink = await screen.findByRole('link', { name: /voltar para o sistema/i })
    expect(backLink).toHaveAttribute('href', '/')
    expect(screen.getByRole('button', { name: /criar academia \/ estúdio/i })).toBeInTheDocument()
  })
})
