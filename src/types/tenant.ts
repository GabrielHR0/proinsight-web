import type { LoginResponse } from '@/types/auth'

export type TenantType = 'ACADEMIA' | 'PERSONAL_AUTONOMO'

export interface TenantAddress {
  rua?: string
  numero?: string
  complemento?: string
  bairro?: string
  cidade?: string
  estado?: string
  cep?: string
}

export interface TenantContact {
  email?: string | null
  phone?: string | null
  address?: TenantAddress | null
}

export interface TenantBranding {
  logoUrl?: string | null
  primaryColor?: string | null
  website?: string | null
}

export interface TenantSettings {
  allowStaffSharing: boolean
  allowStaffCreateProtocols: boolean
}

export interface TenantEntitlement {
  featureKey: string
  limitValue: number | null
  source: string
  expiresAt: string | null
}

export interface UsageCounter {
  periodStart: string | null
  used: number
}

export type BillingCycle = 'MENSAL' | 'ANUAL' | 'TRIMESTRAL' | string

export interface PriceSnapshot {
  priceId: string
  planId: string
  billingCycle: BillingCycle
  basePriceCents: number
  finalPriceCents: number
  discountCentsApplied: number
  appliedDiscountRuleName: string | null
  purchasedAt: string | null
  expiresAt: string | null
}

export interface TenantResponse {
  id: string
  type: TenantType
  name: string
  slug: string
  documentNumber: string | null
  razaoSocial: string | null
  ownerId: string
  active: boolean
  activePlanKey: string | null
  branding?: TenantBranding | null
  contact?: TenantContact | null
  settings?: TenantSettings | null
  members: string[]
  tenantEntitlements?: TenantEntitlement[]
  usageCounters?: Record<string, UsageCounter> | null
  priceSnapshot?: PriceSnapshot | null
  createdAt?: string
  updatedAt?: string
}

export interface OnboardingAcademiaInput {
  name: string
  documentNumber: string
  razaoSocial?: string
  email?: string
  telefone?: string
  endereco?: TenantAddress | string
}

export interface OnboardingPersonalInput {
  name?: string
}

export interface JoinInviteInput {
  code: string
}

export interface OnboardingResponse {
  tenant: TenantResponse
  auth: LoginResponse
}

export type TenantInviteRoleId = 'role_evaluator' | 'role_employee' | 'role_admin'

export interface TenantInviteResponse {
  id: string
  code: string
  tenantId: string
  tenantName: string
  roleId: string
  createdByUserId: string
  maxUses: number
  usedCount: number
  expiresAt: string
  active: boolean
  createdAt: string
}

export interface CreateInviteInput {
  roleId?: string
  maxUses?: number
  expiresInHours?: number
}

export interface UpdateTenantInput {
  name: string
  documentNumber?: string
  razaoSocial?: string
  type?: TenantType
  email?: string
  phone?: string
  address?: TenantAddress
}
