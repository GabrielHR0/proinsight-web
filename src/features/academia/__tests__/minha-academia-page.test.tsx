import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/stores/auth'
import { MinhaAcademiaPage } from '@/features/academia/minha-academia-page'
import { tenantService } from '@/services/tenant-service'
import { tokenStorage } from '@/lib/token'
import type { TenantInviteResponse, TenantResponse } from '@/types/tenant'

vi.mock('@/services/tenant-service', () => ({
  tenantService: {
    getById: vi.fn(),
    update: vi.fn(),
    listInvites: vi.fn(),
    createInvite: vi.fn(),
    revokeInvite: vi.fn(),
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

const sampleTenant: TenantResponse = {
  id: 't-1',
  type: 'ACADEMIA',
  name: 'Academia ProFit',
  slug: 'academia-profit',
  documentNumber: '12.345.678/0001-90',
  razaoSocial: 'ProFit LTDA',
  ownerId: 'u-admin',
  active: true,
  activePlanKey: 'beta',
  contact: {
    email: 'contato@profit.com',
    phone: '(11) 99999-0000',
    address: { rua: 'Rua A', numero: '10', cidade: 'São Paulo', estado: 'SP', cep: '01000-000' },
  },
  members: ['u-eval'],
}

const sampleInvite: TenantInviteResponse = {
  id: 'inv-1',
  code: 'XYZ98765',
  tenantId: 't-1',
  tenantName: 'Academia ProFit',
  roleId: 'role_evaluator',
  createdByUserId: 'u-admin',
  maxUses: 5,
  usedCount: 1,
  expiresAt: new Date(Date.now() + 86400_000).toISOString(),
  active: true,
  createdAt: new Date().toISOString(),
}

function renderMinhaAcademia() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter>
          <MinhaAcademiaPage />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('MinhaAcademiaPage & TenantInvitesSection', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    vi.mocked(tenantService.getById).mockResolvedValue({ data: sampleTenant } as never)
  })

  it('displays tenant details, allows edit, and manages invites for ACADEMIAS_ATUALIZAR admin', async () => {
    const user = userEvent.setup()
    const adminToken = createMockJwt({
      userId: 'u-admin',
      userName: 'Admin',
      sub: 'admin@profit.com',
      academiaIds: ['t-1'],
      academiaPermissoes: { 't-1': ['ACADEMIAS_LER', 'ACADEMIAS_ATUALIZAR'] },
    })
    tokenStorage.set(adminToken, 'refresh')

    vi.mocked(tenantService.listInvites).mockResolvedValue({ data: [sampleInvite] } as never)
    vi.mocked(tenantService.createInvite).mockResolvedValue({
      data: { ...sampleInvite, id: 'inv-2', code: 'NEW12345', roleId: 'role_employee' },
    } as never)
    vi.mocked(tenantService.revokeInvite).mockResolvedValue({ data: undefined } as never)
    vi.mocked(tenantService.update).mockResolvedValue({
      data: { ...sampleTenant, name: 'Academia ProFit Atualizada' },
    } as never)

    renderMinhaAcademia()

    expect(await screen.findByText('Academia ProFit')).toBeInTheDocument()
    expect(screen.getByText('Plano: beta')).toBeInTheDocument()
    expect(await screen.findByText('XYZ98765')).toBeInTheDocument()

    // Create invite
    await user.click(screen.getByRole('button', { name: /gerar convite/i }))
    await user.selectOptions(screen.getByLabelText(/papel/i), 'role_employee')
    await user.click(screen.getByRole('button', { name: /criar convite/i }))

    await waitFor(() => {
      expect(tenantService.createInvite).toHaveBeenCalledWith('t-1', {
        roleId: 'role_employee',
        maxUses: 1,
        expiresInHours: 72,
      })
    })

    // Revoke invite
    await user.click(screen.getByRole('button', { name: /revogar/i }))
    await waitFor(() => {
      expect(tenantService.revokeInvite).toHaveBeenCalledWith('t-1', 'inv-1')
    })

    // Edit tenant
    await user.click(screen.getByRole('button', { name: /editar/i }))
    const nameInput = screen.getByLabelText(/^nome$/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Academia ProFit Atualizada')
    await user.click(screen.getByRole('button', { name: /salvar alterações/i }))

    await waitFor(() => {
      expect(tenantService.update).toHaveBeenCalledWith(
        't-1',
        expect.objectContaining({ name: 'Academia ProFit Atualizada' }),
      )
    })
  })

  it('hides Edit and Invite UI and never calls listInvites for role_evaluator without ACADEMIAS_ATUALIZAR', async () => {
    const evalToken = createMockJwt({
      userId: 'u-eval',
      userName: 'Avaliador',
      sub: 'eval@profit.com',
      academiaIds: ['t-1'],
      academiaPermissoes: { 't-1': ['ACADEMIAS_LER', 'CLIENTES_LER'] },
    })
    tokenStorage.set(evalToken, 'refresh')

    renderMinhaAcademia()

    expect(await screen.findByText('Academia ProFit')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /editar/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /gerar convite|criar convite|novo convite/i })).not.toBeInTheDocument()
    expect(tenantService.listInvites).not.toHaveBeenCalled()
  })
})
