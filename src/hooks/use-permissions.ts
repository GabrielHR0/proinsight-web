import { useAuth } from '@/stores/auth'
import { useMemo } from 'react'

export type Permissao =
  | 'CLIENTES_CRIAR' | 'CLIENTES_LER' | 'CLIENTES_ATUALIZAR' | 'CLIENTES_EXCLUIR'
  | 'AVALIACOES_CRIAR' | 'AVALIACOES_LER' | 'AVALIACOES_ATUALIZAR' | 'AVALIACOES_EXCLUIR'
  | 'AVALIADORES_CRIAR' | 'AVALIADORES_LER' | 'AVALIADORES_ATUALIZAR'
  | 'PROTOCOLOS_LER'
  | 'USUARIOS_CRIAR' | 'USUARIOS_LER' | 'USUARIOS_ATUALIZAR' | 'USUARIOS_EXCLUIR'
  | 'ACADEMIAS_CRIAR' | 'ACADEMIAS_LER' | 'ACADEMIAS_ATUALIZAR'
  | 'RELATORIOS_LER' | 'RELATORIOS_EXPORTAR'
  | 'SUPER_ADMIN'

export function usePermissions() {
  const { user, activeAcademiaId } = useAuth()

  return useMemo(() => {
    const allPermissoes = Object.values(user?.academiaPermissoes ?? {}).flat()
    const isSuperAdmin = allPermissoes.includes('SUPER_ADMIN')

    let permissoes: string[]
    if (activeAcademiaId) {
      const tenantPerms = user?.academiaPermissoes?.[activeAcademiaId] ?? []
      permissoes = isSuperAdmin
        ? Array.from(new Set([...tenantPerms, 'SUPER_ADMIN']))
        : tenantPerms
    } else if (isSuperAdmin) {
      permissoes = Array.from(new Set(allPermissoes))
    } else {
      permissoes = []
    }

    return {
      hasPermission: (perm: Permissao) => permissoes.includes(perm),
      hasAnyPermission: (...perms: Permissao[]) => perms.some((p) => permissoes.includes(p)),
      hasAllPermissions: (...perms: Permissao[]) => perms.every((p) => permissoes.includes(p)),
      permissoes,
    }
  }, [user, activeAcademiaId])
}
