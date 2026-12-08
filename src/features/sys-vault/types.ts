export type TenantType = 'ACADEMIA' | 'PERSONAL_AUTONOMO'

export interface PriceSnapshot {
  priceId?: string | null
  planId?: string | null
  billingCycle?: BillingCycle | 'LIFETIME' | string | null
  basePriceCents?: number | null
  finalPriceCents?: number | null
  discountCentsApplied?: number | null
  appliedDiscountRuleName?: string | null
  purchasedAt?: string | null
  expiresAt?: string | null
  priceCents?: number | null
  originalPriceCents?: number | null
  discountAmountCents?: number | null
  discountDescription?: string | null
}

export interface TenantEntitlement {
  featureKey: string
  limitValue?: number | null
  source: 'PLAN' | 'ADDON' | 'OVERRIDE' | 'TRIAL'
  expiresAt?: string | null
}

export interface UsageCounter {
  periodStart?: string | null
  count: number
}

export interface SysTenantSummary {
  id: string
  name: string
  type: TenantType
  slug?: string | null
  documentNumber?: string | null
  active: boolean
  activePlanKey?: string | null
  ownerId?: string | null
  ownerName?: string | null
  ownerEmail?: string | null
  membersCount: number
  clientesCount: number
  entitlements: TenantEntitlement[]
  usageCounters: Record<string, UsageCounter>
  priceSnapshot?: PriceSnapshot | null
  createdAt?: string | null
}

export interface SysUserDetail {
  id: string
  userName: string
  email: string
  active: boolean
  cref?: string | null
  cpf?: string | null
  createdAt?: string | null
  updatedAt?: string | null
  academiaRoles?: Record<string, string[]>
  ownedTenants: SysTenantSummary[]
  memberTenants: SysTenantSummary[]
}

export interface SysOverview {
  totalUsers: number
  totalTenants: number
  activeTenants: number
  activePlansAssigned: number
  totalClientes: number
  totalPlansCatalog: number
  totalPricesCatalog: number
}

export interface SysAssignPlanRequest {
  planKey: string
  priceId?: string | null
  overrideDurationDays?: number | null
  couponCode?: string | null
  reason?: string | null
}

export type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUAL' | 'ANNUAL'
export type DiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT'
export type DiscountTrigger = 'FIRST_PURCHASE' | 'DATE_RANGE' | 'COUPON'

export interface SysDiscountRule {
  id: string
  name: string
  type: DiscountType
  value: number
  trigger: DiscountTrigger
  validFrom?: string | null
  validTo?: string | null
  couponCode?: string | null
  active: boolean
}

export interface SysPlanCatalogItem {
  id: string
  name: string
  description?: string | null
  targetType?: TenantType | null
  priceCents: number
  durationDays: number
  active: boolean
  grants?: Record<string, number | null> | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface SysPlanPriceItem {
  id: string
  planId: string
  name: string
  billingCycle: BillingCycle | string
  priceCents: number
  currency: string
  active: boolean
  validFrom?: string | null
  validTo?: string | null
  discountRules?: SysDiscountRule[] | null
  createdAt?: string | null
  updatedAt?: string | null
}
