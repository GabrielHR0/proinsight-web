import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { tenantService } from '@/services/tenant-service'
import { unwrapPage } from '@/lib/pagination'
import { useAuth } from '@/stores/auth'

export const MY_TENANTS_QUERY_KEY = ['tenants', 'my'] as const

export function useMyTenants() {
  const { isAuthenticated, activeAcademiaId, switchAcademia } = useAuth()

  const query = useQuery({
    queryKey: MY_TENANTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await tenantService.getMyTenants()
      return unwrapPage(data)
    },
    enabled: isAuthenticated,
    staleTime: 60_000,
    retry: false,
  })

  useEffect(() => {
    if (!query.isSuccess || query.isFetching || !switchAcademia) return
    const tenants = unwrapPage(query.data)

    if (tenants.length === 0) {
      if (activeAcademiaId !== null) {
        switchAcademia(null)
      }
      return
    }

    const exists = activeAcademiaId ? tenants.some((t) => t.id === activeAcademiaId) : false
    if (!exists) {
      const activePreferred = tenants.find((t) => t.active) ?? tenants[0]
      if (activePreferred && activeAcademiaId !== activePreferred.id) {
        switchAcademia(activePreferred.id)
      }
    }
  }, [query.isSuccess, query.isFetching, query.data, activeAcademiaId, switchAcademia])

  return query
}
