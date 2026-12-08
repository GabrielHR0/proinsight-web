import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/stores/auth'
import { MenuDrawerProvider } from '@/stores/menu-drawer'
import { Sidebar } from '@/components/layout/sidebar'
import { TenantSwitcher } from '@/components/layout/tenant-switcher'
import { tenantService } from '@/services/tenant-service'
import { tokenStorage } from '@/lib/token'
import type { TenantResponse } from '@/types/tenant'

vi.mock('@/services/tenant-service', () => ({
  tenantService: {
    getMyTenants: vi.fn(),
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

function makeTenant(overrides: Partial<TenantResponse> = {}): TenantResponse {
  return {
    id: 't-1',
    type: 'ACADEMIA',
    name: 'Academia Alfa',
    slug: 'academia-alfa',
    documentNumber: null,
    razaoSocial: null,
    ownerId: 'u-1',
    active: true,
    activePlanKey: 'beta',
    members: [],
    ...overrides,
  }
}

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MenuDrawerProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </MenuDrawerProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('TenantSwitcher & Sidebar', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('renders CTA link to /onboarding with ZERO select or combobox elements when user has 0 tenants', async () => {
    const token = createMockJwt({
      userId: 'u-0',
      userName: 'Explore',
      sub: 'explore@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })
    tokenStorage.set(token, 'refresh')
    vi.mocked(tenantService.getMyTenants).mockResolvedValue({ data: [] } as never)

    const { container } = renderWithProviders(<Sidebar />)

    const cta = await screen.findByRole('link', { name: /configurar organização/i })
    expect(cta).toHaveAttribute('href', '/onboarding')
    expect(container.querySelectorAll('select').length).toBe(0)
    expect(container.querySelectorAll('[role="combobox"]').length).toBe(0)
  })

  it('renders native select with organizations, switches activeAcademiaId, and updates localStorage', async () => {
    const user = userEvent.setup()
    const token = createMockJwt({
      userId: 'u-multi',
      userName: 'Multi',
      sub: 'multi@test.com',
      academiaIds: ['t-1', 't-2'],
      academiaPermissoes: {
        't-1': ['ACADEMIAS_LER'],
        't-2': ['CLIENTES_LER'],
      },
    })
    tokenStorage.set(token, 'refresh')

    vi.mocked(tenantService.getMyTenants).mockResolvedValue({
      data: [
        makeTenant({ id: 't-1', name: 'Academia Alfa', type: 'ACADEMIA' }),
        makeTenant({ id: 't-2', name: 'Personal Beta', type: 'PERSONAL_AUTONOMO' }),
      ],
    } as never)

    renderWithProviders(<Sidebar />)

    const select = await screen.findByTestId('tenant-switcher')
    expect(select).toHaveValue('t-1')
    expect(screen.getByRole('link', { name: /minha academia/i })).toBeInTheDocument()

    await user.selectOptions(select, 't-2')

    await waitFor(() => {
      expect(select).toHaveValue('t-2')
      expect(localStorage.getItem('proinsight_academia_id')).toBe('t-2')
    })

    // t-2 lacks ACADEMIAS_LER, so Minha Academia link hides reactively
    expect(screen.queryByRole('link', { name: /minha academia/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /nova organização/i })).toHaveAttribute('href', '/onboarding')
  })

  it('self-heals tampered or stale activeAcademiaId against /tenants/my response', async () => {
    const token = createMockJwt({
      userId: 'u-heal',
      userName: 'Heal',
      sub: 'heal@test.com',
      academiaIds: ['stale-id', 't-real'],
      academiaPermissoes: { 'stale-id': ['CLIENTES_LER'], 't-real': ['CLIENTES_LER'] },
    })
    tokenStorage.set(token, 'refresh')
    localStorage.setItem('proinsight_academia_id', 'stale-id')

    vi.mocked(tenantService.getMyTenants).mockResolvedValue({
      data: [makeTenant({ id: 't-real', name: 'Academia Real' })],
    } as never)

    renderWithProviders(<TenantSwitcher />)

    const select = await screen.findByTestId('tenant-switcher')
    await waitFor(() => {
      expect(select).toHaveValue('t-real')
      expect(localStorage.getItem('proinsight_academia_id')).toBe('t-real')
    })
  })
})
