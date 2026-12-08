export interface AdminUser {
  id: string
  userName: string
  email: string
  active: boolean
  cref?: string | null
  cpf?: string | null
  tenantIds?: string[]
  academiaRoles?: Record<string, string[]>
  failedLoginAttempts?: number
  lockedUntil?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}
