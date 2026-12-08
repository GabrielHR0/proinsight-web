import { api } from '@/lib/api'
import { unwrapPage, type PageResponse } from '@/lib/pagination'
import type {
  SysOverview,
  SysUserDetail,
  SysTenantSummary,
  SysAssignPlanRequest,
  SysPlanCatalogItem,
  SysPlanPriceItem,
} from './types'

export async function fetchSysOverview(): Promise<SysOverview> {
  const res = await api.get<SysOverview>('/sys-mgmt/v1/overview')
  return res.data
}

export async function fetchSysUsers(): Promise<SysUserDetail[]> {
  const res = await api.get<SysUserDetail[] | PageResponse<SysUserDetail>>('/sys-mgmt/v1/users')
  return unwrapPage(res.data)
}

export async function fetchSysTenants(): Promise<SysTenantSummary[]> {
  const res = await api.get<SysTenantSummary[] | PageResponse<SysTenantSummary>>('/sys-mgmt/v1/tenants')
  return unwrapPage(res.data)
}

export async function fetchSysPlans(): Promise<{
  plans: SysPlanCatalogItem[]
  prices: SysPlanPriceItem[]
}> {
  const res = await api.get<{
    plans: SysPlanCatalogItem[]
    prices: SysPlanPriceItem[]
  }>('/sys-mgmt/v1/plans')
  return res.data
}

export async function toggleSysUserActive(userId: string): Promise<{ userId: string; active: boolean }> {
  const res = await api.patch<{ userId: string; active: boolean }>(`/sys-mgmt/v1/users/${userId}/toggle-active`)
  return res.data
}

export async function toggleSysTenantActive(tenantId: string): Promise<{ tenantId: string; active: boolean }> {
  const res = await api.patch<{ tenantId: string; active: boolean }>(`/sys-mgmt/v1/tenants/${tenantId}/toggle-active`)
  return res.data
}

export async function assignSysTenantPlan(
  tenantId: string,
  req: SysAssignPlanRequest
): Promise<SysTenantSummary> {
  const res = await api.post<SysTenantSummary>(`/sys-mgmt/v1/tenants/${tenantId}/assign-plan`, req)
  return res.data
}
