import { api } from '@/lib/api'
import { unwrapPage, type PageResponse } from '@/lib/pagination'
import type { AdminUser } from './types'

export async function fetchAllUsers(): Promise<AdminUser[]> {
  const response = await api.get<AdminUser[] | PageResponse<AdminUser>>('/admin/users')
  return unwrapPage(response.data)
}

export async function toggleUserActive(id: string): Promise<AdminUser> {
  const response = await api.patch<AdminUser>(`/admin/users/${id}/toggle-active`)
  return response.data
}
