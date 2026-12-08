import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SysVaultPage } from '@/features/sys-vault/sys-vault-page'
import * as sysVaultApi from '@/features/sys-vault/api'

vi.mock('@/features/sys-vault/api', () => ({
  fetchSysOverview: vi.fn(),
  fetchSysUsers: vi.fn(),
  fetchSysTenants: vi.fn(),
  fetchSysPlans: vi.fn(),
  toggleSysUserActive: vi.fn(),
  toggleSysTenantActive: vi.fn(),
  assignSysTenantPlan: vi.fn(),
}))

function renderSysVault() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <SysVaultPage />
    </QueryClientProvider>,
  )
}

describe('SysVaultPage — Catálogo de Planos & Preços', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(sysVaultApi.fetchSysOverview).mockResolvedValue({
      totalUsers: 4,
      totalTenants: 2,
      activeTenants: 2,
      activePlansAssigned: 2,
      totalClientes: 15,
      totalPlansCatalog: 3,
      totalPricesCatalog: 4,
    })
    vi.mocked(sysVaultApi.fetchSysUsers).mockResolvedValue([])
    vi.mocked(sysVaultApi.fetchSysTenants).mockResolvedValue([])
    vi.mocked(sysVaultApi.fetchSysPlans).mockResolvedValue({
      plans: [
        {
          id: 'beta',
          name: 'Plano Beta (Testes)',
          description: 'Acesso promocional para validação',
          targetType: null,
          priceCents: 0,
          durationDays: 90,
          active: true,
          grants: { clientes: 10, avaliacoes_mes: 30 },
        },
        {
          id: 'personal_starter',
          name: 'Personal Starter',
          description: 'Para personal trainers iniciantes',
          targetType: 'PERSONAL_AUTONOMO',
          priceCents: 4990,
          durationDays: 30,
          active: true,
          grants: { clientes: 25, avaliacoes_mes: 80 },
        },
        {
          id: 'academia_enterprise',
          name: 'Academia Enterprise',
          description: 'Sem limites para redes de academias',
          targetType: 'ACADEMIA',
          priceCents: 39990,
          durationDays: 30,
          active: true,
          grants: { clientes: null, avaliacoes_mes: null, seats: null },
        },
      ],
      prices: [
        {
          id: 'price_beta',
          planId: 'beta',
          name: 'Beta Gratuito (Degustação 90 dias)',
          billingCycle: 'MONTHLY',
          priceCents: 0,
          currency: 'BRL',
          active: true,
          validFrom: null,
          validTo: null,
          discountRules: [],
        },
        {
          id: 'price_personal_starter_mensal',
          planId: 'personal_starter',
          name: 'Personal Starter Mensal',
          billingCycle: 'MONTHLY',
          priceCents: 4990,
          currency: 'BRL',
          active: true,
          validFrom: null,
          validTo: null,
          discountRules: [
            {
              id: 'disc_starter_primeira_compra',
              name: 'Desconto de Boas-Vindas',
              type: 'PERCENTAGE',
              value: 15,
              trigger: 'FIRST_PURCHASE',
              validFrom: null,
              validTo: null,
              couponCode: null,
              active: true,
            },
          ],
        },
        {
          id: 'price_personal_pro_anual',
          planId: 'personal_pro',
          name: 'Personal Pro Anual',
          billingCycle: 'ANNUAL',
          priceCents: 89900,
          currency: 'BRL',
          active: true,
          validFrom: null,
          validTo: null,
          discountRules: [
            {
              id: 'disc_pro_cupom_vip',
              name: 'Cupom VIP',
              type: 'FIXED_AMOUNT',
              value: 2500,
              trigger: 'COUPON',
              validFrom: '2026-01-01',
              validTo: '2026-12-31',
              couponCode: 'PRO2026',
              active: true,
            },
          ],
        },
        {
          id: 'price_legado_inativo',
          planId: 'academia_enterprise',
          name: 'Enterprise Promocional Legado',
          billingCycle: 'QUARTERLY',
          priceCents: 99900,
          currency: 'BRL',
          active: false,
          validFrom: '2026-01-01',
          validTo: '2026-06-30',
          discountRules: [],
        },
      ],
    })
  })

  it('formata preços em BRL sem R$ NaN e exibe vínculo plano: <planId>', async () => {
    const user = userEvent.setup()
    renderSysVault()

    await user.click(screen.getByRole('tab', { name: /catálogo de planos/i }))

    expect(await screen.findByText('Personal Starter Mensal')).toBeInTheDocument()
    expect(screen.getByText('Beta Gratuito (Degustação 90 dias)')).toBeInTheDocument()
    expect(screen.getByText('Personal Pro Anual')).toBeInTheDocument()

    expect(screen.getAllByText(/R\$\s*0,00/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/R\$\s*49,90/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/R\$\s*899,00/)).toBeInTheDocument()
    expect(screen.queryByText(/\bNaN\b/)).not.toBeInTheDocument()

    expect(screen.getByText('plano: beta')).toBeInTheDocument()
    expect(screen.getByText('plano: personal_starter')).toBeInTheDocument()
    expect(screen.getByText('plano: personal_pro')).toBeInTheDocument()
    expect(screen.getByText('ANNUAL')).toBeInTheDocument()
  })

  it('renderiza discountRules (PERCENTAGE e FIXED_AMOUNT), cupom, targetType e grants ilimitados', async () => {
    const user = userEvent.setup()
    renderSysVault()

    await user.click(screen.getByRole('tab', { name: /catálogo de planos/i }))

    expect(await screen.findByText(/Desconto de Boas-Vindas: 15%/)).toBeInTheDocument()
    expect(screen.getByText(/Cupom VIP: R\$\s*25,00/)).toBeInTheDocument()
    expect(screen.getByText(/Cupom: PRO2026/)).toBeInTheDocument()
    expect(screen.queryByText(/2500 FIXED_AMOUNT/)).not.toBeInTheDocument()

    expect(screen.getByText('Público: UNIVERSAL')).toBeInTheDocument()
    expect(screen.getByText('Público: PERSONAL_AUTONOMO')).toBeInTheDocument()
    expect(screen.getByText('Público: ACADEMIA')).toBeInTheDocument()

    expect(screen.getAllByText('∞').length).toBeGreaterThanOrEqual(3)
    expect(screen.getByText('25')).toBeInTheDocument()
    expect(screen.getByText('80')).toBeInTheDocument()

    expect(screen.getByText('Inativo')).toBeInTheDocument()
    expect(screen.getByText(/2026-01-01 até 2026-06-30/)).toBeInTheDocument()
  })

  it('renderiza — (sem R$ NaN ou undefined%) quando priceSnapshot.priceCents ou PERCENTAGE value são undefined', async () => {
    vi.mocked(sysVaultApi.fetchSysTenants).mockResolvedValue([
      {
        id: 'tenant-legacy',
        name: 'Academia Legada',
        type: 'ACADEMIA',
        slug: 'academia-legada',
        active: true,
        activePlanKey: 'academia_pro',
        ownerName: 'Dono Legado',
        ownerEmail: 'dono@legado.com',
        membersCount: 2,
        clientesCount: 10,
        entitlements: [],
        usageCounters: {},
        priceSnapshot: {
          priceCents: undefined as unknown as number,
          billingCycle: 'MONTHLY',
        },
      },
    ])

    vi.mocked(sysVaultApi.fetchSysPlans).mockResolvedValue({
      plans: [],
      prices: [
        {
          id: 'price_pct_missing',
          planId: 'beta',
          name: 'Plano Desconto Incompleto',
          billingCycle: 'MONTHLY',
          priceCents: 1000,
          currency: 'BRL',
          active: true,
          validFrom: null,
          validTo: null,
          discountRules: [
            {
              id: 'disc_missing_pct',
              name: 'Desconto Sem Valor',
              type: 'PERCENTAGE',
              value: undefined as unknown as number,
              trigger: 'COUPON',
              validFrom: null,
              validTo: null,
              couponCode: 'SEMVALOR',
              active: true,
            },
          ],
        },
      ],
    })

    const user = userEvent.setup()
    renderSysVault()

    await user.click(screen.getByRole('tab', { name: /tenants & planos/i }))
    expect(await screen.findByText('Academia Legada')).toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /catálogo de planos/i }))
    expect(await screen.findByText('Plano Desconto Incompleto')).toBeInTheDocument()
    expect(screen.getByText(/Desconto Sem Valor: —/)).toBeInTheDocument()
    expect(screen.queryByText(/undefined%/)).not.toBeInTheDocument()
  })
})
