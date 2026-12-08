import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { QueryClientContext } from '@tanstack/react-query'
import { jwtDecode } from 'jwt-decode'
import { authService } from '@/services/auth-service'
import { tokenStorage } from '@/lib/token'
import { AUTH_EVENTS } from '@/lib/auth-events'
import {
  clearAllExploreFirstDismissed,
  clearExploreFirstDismissed,
} from '@/lib/onboarding-storage'
import type { User, LoginInput, LoginResponse, RegisterInput, JwtPayload } from '@/types/auth'

export const ACADEMIA_STORAGE_KEY = 'proinsight_academia_id'

interface AuthState {
  user: User | null
  activeAcademiaId: string | null
  isAuthenticated: boolean
  isLoading: boolean
}

export interface AuthContextType extends AuthState {
  login: (data: LoginInput) => Promise<void>
  register: (data: RegisterInput) => Promise<void>
  logout: () => Promise<void>
  switchAcademia: (academiaId: string | null) => void
  applyAuthSession: (auth: LoginResponse, preferredAcademiaId?: string) => void
  refreshSession: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

function decodeUserFromToken(token: string, fallbackAuth?: Partial<LoginResponse>): User | null {
  try {
    const payload = jwtDecode<JwtPayload>(token)
    const academiaPermissoes = payload.academiaPermissoes ?? fallbackAuth?.academiaPermissoes ?? {}
    const payloadIds = Array.isArray(payload.academiaIds) ? payload.academiaIds : []
    const permKeys = Object.keys(academiaPermissoes)
    const academiaIds = payloadIds.length > 0 ? payloadIds : permKeys

    return {
      id: payload.userId || fallbackAuth?.userId || '',
      userName: payload.userName || fallbackAuth?.userName || '',
      email: payload.sub || fallbackAuth?.email || '',
      academiaPermissoes,
      academiaIds,
    }
  } catch {
    return null
  }
}

function getValidTenantIds(user: User | null): string[] {
  if (!user) return []
  const ids = new Set<string>([
    ...(user.academiaIds ?? []),
    ...Object.keys(user.academiaPermissoes ?? {}),
  ])
  return Array.from(ids)
}

function resolveActiveAcademiaId(
  user: User | null,
  preferredAcademiaId?: string | null,
): string | null {
  if (!user) return null
  const validIds = getValidTenantIds(user)
  if (validIds.length === 0) return null

  if (preferredAcademiaId && validIds.includes(preferredAcademiaId)) {
    return preferredAcademiaId
  }

  const stored = typeof window !== 'undefined' ? localStorage.getItem(ACADEMIA_STORAGE_KEY) : null
  if (stored && validIds.includes(stored)) {
    return stored
  }

  return validIds[0]
}

function syncAcademiaStorage(academiaId: string | null): void {
  if (typeof window === 'undefined') return
  if (academiaId) {
    localStorage.setItem(ACADEMIA_STORAGE_KEY, academiaId)
  } else {
    localStorage.removeItem(ACADEMIA_STORAGE_KEY)
  }
}

function isTokenExpired(token: string): boolean {
  try {
    const payload = jwtDecode<JwtPayload>(token)
    return payload.exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

function getInitialAuthState(): AuthState {
  const token = tokenStorage.getToken()
  if (!token) {
    return { user: null, activeAcademiaId: null, isAuthenticated: false, isLoading: false }
  }

  const user = decodeUserFromToken(token)
  if (!user) {
    tokenStorage.clear()
    syncAcademiaStorage(null)
    return { user: null, activeAcademiaId: null, isAuthenticated: false, isLoading: false }
  }

  if (isTokenExpired(token)) {
    return { user: null, activeAcademiaId: null, isAuthenticated: false, isLoading: true }
  }

  const activeAcademiaId = resolveActiveAcademiaId(user)
  syncAcademiaStorage(activeAcademiaId)

  return { user, activeAcademiaId, isAuthenticated: true, isLoading: false }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(getInitialAuthState)
  const queryClient = useContext(QueryClientContext)
  const stateRef = useRef(state)
  stateRef.current = state
  const prevAuthContextKeyRef = useRef<string>(
    `${state.isAuthenticated}:${state.user?.id ?? ''}:${state.activeAcademiaId ?? ''}`,
  )

  useEffect(() => {
    const nextKey = `${state.isAuthenticated}:${state.user?.id ?? ''}:${state.activeAcademiaId ?? ''}`
    if (nextKey !== prevAuthContextKeyRef.current) {
      prevAuthContextKeyRef.current = nextKey
      if (state.isAuthenticated) {
        queryClient?.invalidateQueries()
      }
    }
  }, [state.isAuthenticated, state.user?.id, state.activeAcademiaId, queryClient])

  const applyAuthSession = useCallback(
    (auth: LoginResponse, preferredAcademiaId?: string) => {
      tokenStorage.set(auth.token, auth.refreshToken)
      const user = decodeUserFromToken(auth.token, auth)
      if (!user) {
        tokenStorage.clear()
        syncAcademiaStorage(null)
        setState({ user: null, activeAcademiaId: null, isAuthenticated: false, isLoading: false })
        return
      }

      const validIds = getValidTenantIds(user)
      const nextAcademiaId = resolveActiveAcademiaId(user, preferredAcademiaId)
      syncAcademiaStorage(nextAcademiaId)

      if (validIds.length > 0 && user.id) {
        clearExploreFirstDismissed(user.id)
      }

      setState({
        user,
        activeAcademiaId: nextAcademiaId,
        isAuthenticated: true,
        isLoading: false,
      })
    },
    [],
  )

  const switchAcademia = useCallback(
    (academiaId: string | null) => {
      syncAcademiaStorage(academiaId)
      const currentUserId = stateRef.current.user?.id
      if (academiaId && currentUserId) {
        clearExploreFirstDismissed(currentUserId)
      }
      setState((prev) => ({
        ...prev,
        activeAcademiaId: academiaId,
      }))
    },
    [],
  )

  const refreshSession = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken()
    if (!refreshToken) return
    const { data } = await authService.refresh(refreshToken)
    applyAuthSession(data, stateRef.current.activeAcademiaId ?? undefined)
  }, [applyAuthSession])

  // Token expirado no boot → tenta refresh silencioso
  useEffect(() => {
    const token = tokenStorage.getToken()
    if (!token || !isTokenExpired(token)) return

    const refreshToken = tokenStorage.getRefreshToken()
    if (!refreshToken) {
      tokenStorage.clear()
      syncAcademiaStorage(null)
      setState({ user: null, activeAcademiaId: null, isAuthenticated: false, isLoading: false })
      return
    }

    authService
      .refresh(refreshToken)
      .then(({ data }) => {
        applyAuthSession(data)
      })
      .catch(() => {
        tokenStorage.clear()
        syncAcademiaStorage(null)
        setState({ user: null, activeAcademiaId: null, isAuthenticated: false, isLoading: false })
      })
  }, [applyAuthSession])

  // Sessão expirada globalmente (401 sem refresh válido) → limpa tudo
  useEffect(() => {
    function onSessionExpired() {
      tokenStorage.clear()
      syncAcademiaStorage(null)
      clearAllExploreFirstDismissed()
      setState({ user: null, activeAcademiaId: null, isAuthenticated: false, isLoading: false })
      queryClient?.clear()
    }
    window.addEventListener(AUTH_EVENTS.sessionExpired, onSessionExpired)
    return () => window.removeEventListener(AUTH_EVENTS.sessionExpired, onSessionExpired)
  }, [queryClient])

  // Token renovado pelo interceptor → sincroniza user/permissões e tenant ativo
  useEffect(() => {
    function onTokenRefreshed(event: Event) {
      const { token } = (event as CustomEvent<{ token: string }>).detail
      const user = decodeUserFromToken(token)
      if (!user) return
      const nextAcademiaId = resolveActiveAcademiaId(user, stateRef.current.activeAcademiaId)
      syncAcademiaStorage(nextAcademiaId)
      setState({ user, activeAcademiaId: nextAcademiaId, isAuthenticated: true, isLoading: false })
    }
    window.addEventListener(AUTH_EVENTS.tokenRefreshed, onTokenRefreshed)
    return () => window.removeEventListener(AUTH_EVENTS.tokenRefreshed, onTokenRefreshed)
  }, [])

  const login = useCallback(
    async (data: LoginInput) => {
      const { data: response } = await authService.login(data)
      applyAuthSession(response)
    },
    [applyAuthSession],
  )

  const register = useCallback(
    async (data: RegisterInput) => {
      const { data: response } = await authService.register(data)
      applyAuthSession(response)
    },
    [applyAuthSession],
  )

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // ignora erro de rede — limpa estado local mesmo assim
    } finally {
      tokenStorage.clear()
      syncAcademiaStorage(null)
      clearAllExploreFirstDismissed()
      setState({ user: null, activeAcademiaId: null, isAuthenticated: false, isLoading: false })
      queryClient?.clear()
    }
  }, [queryClient])

  return (
    <AuthContext.Provider
      value={{
        ...state,
        login,
        register,
        logout,
        switchAcademia,
        applyAuthSession,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider')
  return ctx
}
