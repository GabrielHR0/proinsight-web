import { Route, Routes, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { useCurrentUser } from '@/hooks/use-user'
import { isExploreFirstDismissed } from '@/lib/onboarding-storage'
import { RootLayout } from '@/components/layout/root-layout'
import { Skeleton } from '@/components/ui/skeleton'
import { LoginPage } from '@/features/auth/login-page'
import { RegisterPage } from '@/features/auth/register-page'
import { ForgotPasswordPage } from '@/features/auth/forgot-password-page'
import { ResetPasswordPage } from '@/features/auth/reset-password-page'
import { OnboardingPage } from '@/features/onboarding/onboarding-page'
import { MinhaAcademiaPage } from '@/features/academia/minha-academia-page'
import { HomePage } from '@/features/home'
import { HubPage, ProtocoloDetailPage } from '@/features/avaliacoes'
import { AnalysisPage } from '@/features/analysis'
import { HistoryPage } from '@/features/history'
import { CategoriesPage } from '@/features/categories'
import { ProfilePage } from '@/features/profile'
import { SettingsPage } from '@/features/settings'
import { AlunosPage, ClienteDetailPage } from '@/features/clientes'
import { NovaAvaliacaoPage, AvaliacaoIncrementalPage, Vo2MaxEsteiraPage } from '@/features/avaliacao'
import { AgendaPage } from '@/features/agenda'
import { NotFoundPage } from '@/features/not-found'
import { SysVaultPage } from '@/features/sys-vault'
import { ProtectedFeature } from '@/components/auth/protected-feature'
import type { User } from '@/types/auth'

function PageSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col gap-4 p-6 pt-12">
      <Skeleton className="h-8 w-48 rounded-xl" />
      <Skeleton className="h-4 w-32 rounded-xl" />
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
      <Skeleton className="mt-2 h-64 rounded-2xl" />
    </div>
  )
}

export function isSuperAdminUser(user: User | null): boolean {
  return Object.values(user?.academiaPermissoes ?? {})
    .flat()
    .includes('SUPER_ADMIN')
}

export function userHasTenant(user: User | null): boolean {
  return (
    (user?.academiaIds?.length ?? 0) > 0 ||
    Object.keys(user?.academiaPermissoes ?? {}).length > 0
  )
}

export function needsOnboarding(user: User | null): boolean {
  if (!user) return false
  if (isSuperAdminUser(user)) return false
  if (userHasTenant(user)) return false
  if (isExploreFirstDismissed(user.id)) return false
  return true
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()

  if (isLoading) return <PageSkeleton />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (location.pathname !== '/onboarding' && needsOnboarding(user)) {
    return <Navigate to="/onboarding" replace />
  }
  return <>{children}</>
}

export function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth()
  if (isLoading) return <PageSkeleton />
  if (isAuthenticated) {
    return <Navigate to={needsOnboarding(user) ? '/onboarding' : '/'} replace />
  }
  return <>{children}</>
}

export function SplashOrHome() {
  const { isAuthenticated, isLoading, user } = useAuth()
  useCurrentUser()

  if (isLoading) return <PageSkeleton />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (needsOnboarding(user)) return <Navigate to="/onboarding" replace />
  return (
    <RootLayout>
      <HomePage />
    </RootLayout>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Raiz — valida login com /auth/me; não logado vai para /login */}
      <Route index element={<SplashOrHome />} />

      {/* Rotas públicas */}
      <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
      <Route path="/esqueci-senha" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Onboarding em tela cheia (fora do RootLayout) */}
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute>
            <OnboardingPage />
          </ProtectedRoute>
        }
      />

      {/* Rotas protegidas */}
      <Route
        element={
          <ProtectedRoute>
            <RootLayout />
          </ProtectedRoute>
        }
      >
        <Route path="avaliacoes" element={<HubPage />} />
        <Route path="avaliacoes/protocolo/:id" element={<ProtocoloDetailPage />} />
        <Route path="analise" element={<AnalysisPage />} />
        <Route path="historico" element={<HistoryPage />} />
        <Route path="categorias" element={<CategoriesPage />} />
        <Route path="perfil" element={<ProfilePage />} />
        <Route path="configuracoes" element={<SettingsPage />} />
        <Route path="clientes" element={<ProtectedFeature perm="CLIENTES_LER"><AlunosPage /></ProtectedFeature>} />
        <Route path="clientes/:id" element={<ProtectedFeature perm="CLIENTES_LER"><ClienteDetailPage /></ProtectedFeature>} />
        <Route path="avaliacao/nova" element={<ProtectedFeature perm="AVALIACOES_CRIAR"><NovaAvaliacaoPage /></ProtectedFeature>} />
        <Route path="avaliacao/incremental" element={<ProtectedFeature perm="AVALIACOES_CRIAR"><AvaliacaoIncrementalPage /></ProtectedFeature>} />
        <Route path="avaliacao/vo2max-esteira" element={<ProtectedFeature perm="AVALIACOES_CRIAR"><Vo2MaxEsteiraPage /></ProtectedFeature>} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="minha-academia" element={<ProtectedFeature perm="ACADEMIAS_LER"><MinhaAcademiaPage /></ProtectedFeature>} />
        <Route
          path="sys-internal/x89-vault"
          element={
            <ProtectedFeature perm="SUPER_ADMIN" fallback={<NotFoundPage />}>
              <SysVaultPage />
            </ProtectedFeature>
          }
        />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
