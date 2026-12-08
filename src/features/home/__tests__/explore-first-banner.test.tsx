import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '@/stores/auth'
import { ExploreFirstBanner } from '@/features/home/components/explore-first-banner'
import { tokenStorage } from '@/lib/token'

function createMockJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = btoa(
    JSON.stringify({ ...payload, iat: Date.now() / 1000, exp: Date.now() / 1000 + 86400 }),
  )
  const signature = btoa('fake-signature')
  return `${header}.${body}.${signature}`
}

function renderBanner() {
  return render(
    <AuthProvider>
      <MemoryRouter>
        <ExploreFirstBanner />
      </MemoryRouter>
    </AuthProvider>,
  )
}

describe('ExploreFirstBanner', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders banner with CTAs to /onboarding and /avaliacoes for 0-tenant user', () => {
    const token = createMockJwt({
      userId: 'u-explore',
      userName: 'Explore',
      sub: 'explore@test.com',
      academiaIds: [],
      academiaPermissoes: {},
    })
    tokenStorage.set(token, 'refresh')

    renderBanner()

    expect(screen.getByText(/modo explorar primeiro/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /configurar organização/i })).toHaveAttribute('href', '/onboarding')
    expect(screen.getByRole('link', { name: /explorar protocolos/i })).toHaveAttribute('href', '/avaliacoes')
  })

  it('does not render for user with active tenant', () => {
    const token = createMockJwt({
      userId: 'u-tenant',
      userName: 'Tenant User',
      sub: 'tenant@test.com',
      academiaIds: ['t-1'],
      academiaPermissoes: { 't-1': ['CLIENTES_LER'] },
    })
    tokenStorage.set(token, 'refresh')

    renderBanner()

    expect(screen.queryByText(/modo explorar primeiro/i)).not.toBeInTheDocument()
  })

  it('does not render for SUPER_ADMIN', () => {
    const token = createMockJwt({
      userId: 'super-1',
      userName: 'Admin',
      sub: 'admin@proinsight.com',
      academiaIds: [],
      academiaPermissoes: { global: ['SUPER_ADMIN'] },
    })
    tokenStorage.set(token, 'refresh')

    renderBanner()

    expect(screen.queryByText(/modo explorar primeiro/i)).not.toBeInTheDocument()
  })
})
