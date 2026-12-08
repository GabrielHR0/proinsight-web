import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { AuthProvider, useAuth } from '@/stores/auth'
import { usePermissions } from '@/hooks/use-permissions'
import { tokenStorage } from '@/lib/token'

function createMockJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = btoa(
    JSON.stringify({ ...payload, iat: Date.now() / 1000, exp: Date.now() / 1000 + 86400 }),
  )
  const signature = btoa('fake-signature')
  return `${header}.${body}.${signature}`
}

function createWrapper() {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <AuthProvider>{children}</AuthProvider>
  }
}

describe('usePermissions reactivity & RBAC', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('reactively updates permissions when switchAcademia changes activeAcademiaId', () => {
    const token = createMockJwt({
      userId: 'user-multi',
      userName: 'Multi Tenant',
      sub: 'multi@test.com',
      academiaIds: ['acad-admin', 'acad-eval'],
      academiaPermissoes: {
        'acad-admin': ['ACADEMIAS_LER', 'ACADEMIAS_ATUALIZAR', 'CLIENTES_CRIAR'],
        'acad-eval': ['ACADEMIAS_LER', 'CLIENTES_LER'],
      },
    })
    tokenStorage.set(token, 'refresh')

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        perms: usePermissions(),
      }),
      { wrapper: createWrapper() },
    )

    expect(result.current.auth.activeAcademiaId).toBe('acad-admin')
    expect(result.current.perms.hasPermission('ACADEMIAS_ATUALIZAR')).toBe(true)
    expect(result.current.perms.hasPermission('CLIENTES_CRIAR')).toBe(true)

    act(() => {
      result.current.auth.switchAcademia('acad-eval')
    })

    expect(result.current.auth.activeAcademiaId).toBe('acad-eval')
    expect(result.current.perms.hasPermission('ACADEMIAS_ATUALIZAR')).toBe(false)
    expect(result.current.perms.hasPermission('CLIENTES_CRIAR')).toBe(false)
    expect(result.current.perms.hasPermission('CLIENTES_LER')).toBe(true)
  })

  it('returns empty permissions when !isSuperAdmin and activeAcademiaId is null', () => {
    const token = createMockJwt({
      userId: 'user-explore',
      userName: 'Explore',
      sub: 'explore@test.com',
      academiaIds: ['acad-1'],
      academiaPermissoes: { 'acad-1': ['CLIENTES_CRIAR', 'ACADEMIAS_ATUALIZAR'] },
    })
    tokenStorage.set(token, 'refresh')

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        perms: usePermissions(),
      }),
      { wrapper: createWrapper() },
    )

    act(() => {
      result.current.auth.switchAcademia(null)
    })

    expect(result.current.perms.permissoes).toEqual([])
    expect(result.current.perms.hasPermission('CLIENTES_CRIAR')).toBe(false)
    expect(result.current.perms.hasAnyPermission('ACADEMIAS_ATUALIZAR', 'CLIENTES_LER')).toBe(false)
  })

  it('preserves SUPER_ADMIN permission when activeAcademiaId is null or switched', () => {
    const token = createMockJwt({
      userId: 'super-1',
      userName: 'Admin',
      sub: 'admin@proinsight.com',
      academiaIds: ['acad-1'],
      academiaPermissoes: {
        global: ['SUPER_ADMIN'],
        'acad-1': ['CLIENTES_LER'],
      },
    })
    tokenStorage.set(token, 'refresh')

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        perms: usePermissions(),
      }),
      { wrapper: createWrapper() },
    )

    expect(result.current.perms.hasPermission('SUPER_ADMIN')).toBe(true)
    expect(result.current.perms.hasPermission('CLIENTES_LER')).toBe(true)

    act(() => {
      result.current.auth.switchAcademia(null)
    })

    expect(result.current.perms.hasPermission('SUPER_ADMIN')).toBe(true)
  })
})
