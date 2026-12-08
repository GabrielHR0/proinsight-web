import { api } from '@/lib/api'
import type { PageResponse } from '@/lib/pagination'
import type {
  CreateInviteInput,
  OnboardingAcademiaInput,
  OnboardingPersonalInput,
  OnboardingResponse,
  TenantInviteResponse,
  TenantResponse,
  UpdateTenantInput,
} from '@/types/tenant'

export const tenantService = {
  getMyTenants() {
    return api.get<TenantResponse[] | PageResponse<TenantResponse>>('/tenants/my')
  },

  getById(id: string) {
    return api.get<TenantResponse>(`/tenants/${id}`)
  },

  update(id: string, data: UpdateTenantInput) {
    return api.put<TenantResponse>(`/tenants/${id}`, data)
  },

  onboardingAcademia(data: OnboardingAcademiaInput) {
    return api.post<OnboardingResponse>('/onboarding/academia', data)
  },

  onboardingPersonal(data?: OnboardingPersonalInput) {
    return api.post<OnboardingResponse>('/onboarding/personal', data ?? {})
  },

  joinByInvite(code: string) {
    return api.post<OnboardingResponse>('/onboarding/join', { code })
  },

  listInvites(tenantId: string) {
    return api.get<TenantInviteResponse[] | PageResponse<TenantInviteResponse>>(`/tenants/${tenantId}/invites`)
  },

  createInvite(tenantId: string, data?: CreateInviteInput) {
    return api.post<TenantInviteResponse>(`/tenants/${tenantId}/invites`, data ?? {})
  },

  revokeInvite(tenantId: string, inviteId: string) {
    return api.delete<void>(`/tenants/${tenantId}/invites/${inviteId}`)
  },
}
