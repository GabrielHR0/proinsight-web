import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ShieldAlert,
  Users,
  Building2,
  Layers,
  Activity,
  Search,
  CheckCircle2,
  CreditCard,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Award,
  Sparkles,
  Crown,
  Filter,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  fetchSysOverview,
  fetchSysUsers,
  fetchSysTenants,
  fetchSysPlans,
  toggleSysUserActive,
  toggleSysTenantActive,
  assignSysTenantPlan,
} from './api'
import type { SysTenantSummary, SysAssignPlanRequest } from './types'

function formatBrlFromCents(cents: number | null | undefined, currency = 'BRL'): string {
  if (typeof cents !== 'number' || Number.isNaN(cents)) return '—'
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: currency || 'BRL',
  })
}

export function SysVaultPage() {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'tenants' | 'plans'>('overview')

  // Search states
  const [userSearch, setUserSearch] = useState('')
  const [tenantSearch, setTenantSearch] = useState('')
  const [userStatusFilter, setUserStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')
  const [tenantTypeFilter, setTenantTypeFilter] = useState<'ALL' | 'ACADEMIA' | 'PERSONAL_AUTONOMO'>('ALL')

  // Expanded rows for users
  const [expandedUserIds, setExpandedUserIds] = useState<Set<string>>(new Set())

  // Modal assign plan state
  const [assignModalOpen, setAssignModalOpen] = useState(false)
  const [selectedTenantForPlan, setSelectedTenantForPlan] = useState<SysTenantSummary | null>(null)
  const [selectedPlanKey, setSelectedPlanKey] = useState('personal_pro')
  const [overrideDays, setOverrideDays] = useState<number | ''>(30)
  const [couponCode, setCouponCode] = useState('')
  const [assignReason, setAssignReason] = useState('Super Admin Override')

  // Queries
  const {
    data: overview,
    isLoading: loadingOverview,
    refetch: refetchOverview,
    isRefetching: refetchingOverview,
  } = useQuery({
    queryKey: ['sys-mgmt', 'overview'],
    queryFn: fetchSysOverview,
  })

  const {
    data: users = [],
    isLoading: loadingUsers,
    refetch: refetchUsers,
    isRefetching: refetchingUsers,
  } = useQuery({
    queryKey: ['sys-mgmt', 'users'],
    queryFn: fetchSysUsers,
  })

  const {
    data: tenants = [],
    isLoading: loadingTenants,
    refetch: refetchTenants,
    isRefetching: refetchingTenants,
  } = useQuery({
    queryKey: ['sys-mgmt', 'tenants'],
    queryFn: fetchSysTenants,
  })

  const {
    data: plansData,
    isLoading: loadingPlans,
  } = useQuery({
    queryKey: ['sys-mgmt', 'plans'],
    queryFn: fetchSysPlans,
  })

  // Mutations
  const toggleUserMutation = useMutation({
    mutationFn: toggleSysUserActive,
    onSuccess: (data) => {
      toast.success(`Status do usuário atualizado: ${data.active ? 'Ativo' : 'Inativo'}`)
      queryClient.invalidateQueries({ queryKey: ['sys-mgmt', 'users'] })
      queryClient.invalidateQueries({ queryKey: ['sys-mgmt', 'overview'] })
    },
    onError: () => {
      toast.error('Erro ao alterar status do usuário')
    },
  })

  const toggleTenantMutation = useMutation({
    mutationFn: toggleSysTenantActive,
    onSuccess: (data) => {
      toast.success(`Status da organização atualizado: ${data.active ? 'Ativo' : 'Inativo'}`)
      queryClient.invalidateQueries({ queryKey: ['sys-mgmt', 'tenants'] })
      queryClient.invalidateQueries({ queryKey: ['sys-mgmt', 'overview'] })
      queryClient.invalidateQueries({ queryKey: ['sys-mgmt', 'users'] })
    },
    onError: () => {
      toast.error('Erro ao alterar status da organização')
    },
  })

  const assignPlanMutation = useMutation({
    mutationFn: ({ tenantId, req }: { tenantId: string; req: SysAssignPlanRequest }) =>
      assignSysTenantPlan(tenantId, req),
    onSuccess: (updated) => {
      toast.success(`Plano [${updated.activePlanKey?.toUpperCase()}] aplicado com sucesso a ${updated.name}!`)
      setAssignModalOpen(false)
      queryClient.invalidateQueries({ queryKey: ['sys-mgmt', 'tenants'] })
      queryClient.invalidateQueries({ queryKey: ['sys-mgmt', 'overview'] })
      queryClient.invalidateQueries({ queryKey: ['sys-mgmt', 'users'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Erro ao atribuir plano à organização')
    },
  })

  const toggleExpandUser = (userId: string) => {
    setExpandedUserIds((prev) => {
      const next = new Set(prev)
      if (next.has(userId)) next.delete(userId)
      else next.add(userId)
      return next
    })
  }

  const handleOpenAssignModal = (tenant: SysTenantSummary) => {
    setSelectedTenantForPlan(tenant)
    setSelectedPlanKey(tenant.activePlanKey || plansData?.plans?.[0]?.id || 'personal_pro')
    setOverrideDays(30)
    setCouponCode('')
    setAssignReason('Ajuste administrativo por Super Admin')
    setAssignModalOpen(true)
  }

  const handleConfirmAssignPlan = () => {
    if (!selectedTenantForPlan) return
    assignPlanMutation.mutate({
      tenantId: selectedTenantForPlan.id,
      req: {
        planKey: selectedPlanKey,
        overrideDurationDays: typeof overrideDays === 'number' && overrideDays > 0 ? overrideDays : null,
        couponCode: couponCode.trim() || null,
        reason: assignReason.trim() || null,
      },
    })
  }

  // Filtered lists
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = userSearch.toLowerCase()
      const matchSearch =
        u.userName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.cref && u.cref.toLowerCase().includes(q)) ||
        (u.cpf && u.cpf.includes(q))
      const matchStatus =
        userStatusFilter === 'ALL'
          ? true
          : userStatusFilter === 'ACTIVE'
          ? u.active
          : !u.active
      return matchSearch && matchStatus
    })
  }, [users, userSearch, userStatusFilter])

  const filteredTenants = useMemo(() => {
    return tenants.filter((t) => {
      const q = tenantSearch.toLowerCase()
      const matchSearch =
        t.name.toLowerCase().includes(q) ||
        (t.slug && t.slug.toLowerCase().includes(q)) ||
        (t.ownerName && t.ownerName.toLowerCase().includes(q)) ||
        (t.ownerEmail && t.ownerEmail.toLowerCase().includes(q))
      const matchType =
        tenantTypeFilter === 'ALL' ? true : t.type === tenantTypeFilter
      return matchSearch && matchType
    })
  }, [tenants, tenantSearch, tenantTypeFilter])

  return (
    <div className="space-y-6 p-4 md:p-8 max-w-7xl mx-auto">
      {/* Top Banner / Stealth Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b pb-5 border-border/40">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary border border-primary/20">
              <ShieldAlert className="h-3.5 w-3.5" />
              Gestão Central • Super Admin
            </span>
            <span className="text-xs text-muted-foreground font-mono bg-muted/60 px-2 py-0.5 rounded-md">SYS-VAULT</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight mt-1 text-foreground">
            Painel Central de Governança Global
          </h1>
          <p className="text-sm text-muted-foreground">
            Acesso executivo para gestão de usuários, unidades cadastradas, assinaturas e catálogo de planos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetchOverview()
              refetchUsers()
              refetchTenants()
            }}
            disabled={refetchingOverview || refetchingUsers || refetchingTenants}
            className="gap-2"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                refetchingOverview || refetchingUsers || refetchingTenants ? 'animate-spin' : ''
              }`}
            />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Main KPI Stats Bar */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
        <Card className="bg-card/70 border-border/50">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              Total de Usuários
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {loadingOverview ? <Skeleton className="h-7 w-12" /> : overview?.totalUsers}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[11px] text-muted-foreground">Contas cadastradas na plataforma</p>
          </CardContent>
        </Card>

        <Card className="bg-card/70 border-border/50">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              Academias & Espaços
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {loadingOverview ? (
                <Skeleton className="h-7 w-12" />
              ) : (
                <>
                  {overview?.activeTenants}
                  <span className="text-sm font-normal text-muted-foreground">
                    /{overview?.totalTenants}
                  </span>
                </>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[11px] text-emerald-500 font-medium">Unidades ativas / total</p>
          </CardContent>
        </Card>

        <Card className="bg-card/70 border-border/50">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              Planos Vinculados
              <Award className="h-4 w-4 text-amber-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-amber-500">
              {loadingOverview ? <Skeleton className="h-7 w-12" /> : overview?.activePlansAssigned}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[11px] text-muted-foreground">Assinaturas ativas no banco</p>
          </CardContent>
        </Card>

        <Card className="bg-card/70 border-border/50">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              Alunos / Clientes
              <Activity className="h-4 w-4 text-primary" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {loadingOverview ? <Skeleton className="h-7 w-12" /> : overview?.totalClientes}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[11px] text-muted-foreground">Cadastrados em academias</p>
          </CardContent>
        </Card>

        <Card className="bg-card/70 border-border/50 col-span-2 sm:col-span-4 lg:col-span-1">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              Catálogo
              <Layers className="h-4 w-4 text-muted-foreground" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {loadingOverview ? (
                <Skeleton className="h-7 w-12" />
              ) : (
                `${overview?.totalPlansCatalog} planos`
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[11px] text-muted-foreground">
              {overview?.totalPricesCatalog} tabelas de preço
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs Navigation */}
      <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)} className="space-y-4">
        <TabsList className="bg-muted/50 p-1">
          <TabsTrigger value="overview" className="gap-2">
            <Activity className="h-4 w-4" />
            Visão Geral
          </TabsTrigger>
          <TabsTrigger value="users" className="gap-2">
            <Users className="h-4 w-4" />
            Usuários ({users.length})
          </TabsTrigger>
          <TabsTrigger value="tenants" className="gap-2">
            <Building2 className="h-4 w-4" />
            Tenants & Planos ({tenants.length})
          </TabsTrigger>
          <TabsTrigger value="plans" className="gap-2">
            <Crown className="h-4 w-4" />
            Catálogo de Planos
          </TabsTrigger>
        </TabsList>

        {/* ── TAB 1: VISÃO GERAL ────────────────────────────────────────── */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" />
                  Tenants Recentes e Planos Ativos
                </CardTitle>
                <CardDescription className="text-xs">
                  Últimos ambientes criados na plataforma
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {loadingTenants ? (
                  <Skeleton className="h-32 w-full" />
                ) : tenants.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhum tenant cadastrado.</p>
                ) : (
                  tenants.slice(0, 5).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between border-b border-border/40 pb-2 text-sm"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{t.name}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {t.type}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Dono: {t.ownerName} ({t.ownerEmail})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          className={`text-xs ${
                            t.activePlanKey === 'pro' || t.activePlanKey === 'academia_pro'
                              ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                              : 'bg-primary/10 text-primary border-primary/20'
                          }`}
                        >
                          {t.activePlanKey ? t.activePlanKey.toUpperCase() : 'SEM PLANO'}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setActiveTab('tenants')
                            setTenantSearch(t.name)
                          }}
                        >
                          Ver
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Usuários Recentes
                </CardTitle>
                <CardDescription className="text-xs">
                  Novos profissionais e donos cadastrados
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {loadingUsers ? (
                  <Skeleton className="h-32 w-full" />
                ) : users.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhum usuário cadastrado.</p>
                ) : (
                  users.slice(0, 5).map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between border-b border-border/40 pb-2 text-sm"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{u.userName}</span>
                          {u.active ? (
                            <span className="inline-flex items-center text-[10px] text-emerald-500 font-semibold">
                              ● Ativo
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-[10px] text-red-500 font-semibold">
                              ● Inativo
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {u.ownedTenants.length} org(s)
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── TAB 2: USUÁRIOS & VÍNCULOS ───────────────────────────────── */}
        <TabsContent value="users" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2 justify-between items-stretch sm:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, email, CPF ou CREF..."
                className="pl-9"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Button
                variant={userStatusFilter === 'ALL' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setUserStatusFilter('ALL')}
              >
                Todos
              </Button>
              <Button
                variant={userStatusFilter === 'ACTIVE' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setUserStatusFilter('ACTIVE')}
              >
                Ativos
              </Button>
              <Button
                variant={userStatusFilter === 'INACTIVE' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setUserStatusFilter('INACTIVE')}
              >
                Inativos
              </Button>
            </div>
          </div>

          <Card className="border-border/50">
            <CardContent className="p-0">
              {loadingUsers ? (
                <div className="p-6 space-y-3">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum usuário encontrado com os filtros selecionados.
                </div>
              ) : (
                <div className="divide-y divide-border/40">
                  {filteredUsers.map((user) => {
                    const isExpanded = expandedUserIds.has(user.id)
                    const totalTenants = (user.ownedTenants?.length || 0) + (user.memberTenants?.length || 0)

                    return (
                      <div key={user.id} className="p-4 transition hover:bg-muted/20">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
                              {user.userName.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-foreground">{user.userName}</span>
                                {user.active ? (
                                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[10px]">
                                    Ativo
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20 text-[10px]">
                                    Bloqueado / Inativo
                                  </Badge>
                                )}
                                {user.cref && (
                                  <Badge variant="secondary" className="text-[10px]">
                                    CREF: {user.cref}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {user.email} • ID: <code className="font-mono text-[11px]">{user.id}</code>
                              </p>
                              {user.createdAt && (
                                <p className="text-[11px] text-muted-foreground/70">
                                  Cadastrado em {new Date(user.createdAt).toLocaleDateString('pt-BR')}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-4 self-end md:self-center">
                            {/* Toggle active switch */}
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">
                                {user.active ? 'Habilitado' : 'Desabilitado'}
                              </span>
                              <Switch
                                checked={user.active}
                                onCheckedChange={() => toggleUserMutation.mutate(user.id)}
                                disabled={toggleUserMutation.isPending}
                              />
                            </div>

                            {/* Expand tenants button */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => toggleExpandUser(user.id)}
                              className="gap-1.5 text-xs"
                            >
                              <Building2 className="h-3.5 w-3.5" />
                              Tenants ({totalTenants})
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>
                        </div>

                        {/* Expanded details (Tenants owned and member) */}
                        {isExpanded && (
                          <div className="mt-4 pt-4 border-t border-border/30 bg-muted/10 rounded-lg p-3 space-y-3">
                            <div>
                              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                <Crown className="h-3.5 w-3.5 text-amber-500" />
                                Organizações Próprias (Owner): {user.ownedTenants.length}
                              </h4>
                              {user.ownedTenants.length === 0 ? (
                                <p className="text-xs text-muted-foreground italic pl-2">
                                  Este usuário não é proprietário de nenhuma organização.
                                </p>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {user.ownedTenants.map((ot) => (
                                    <div
                                      key={ot.id}
                                      className="border border-border/50 rounded p-2.5 bg-card/60 flex items-center justify-between"
                                    >
                                      <div>
                                        <div className="flex items-center gap-1.5">
                                          <span className="font-medium text-xs text-foreground">{ot.name}</span>
                                          <Badge variant="outline" className="text-[9px]">
                                            {ot.type}
                                          </Badge>
                                        </div>
                                        <p className="text-[11px] text-muted-foreground">
                                          Plano: <span className="font-semibold text-amber-500">{ot.activePlanKey?.toUpperCase() || 'NENHUM'}</span> • {ot.clientesCount} alunos
                                        </p>
                                      </div>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 text-xs"
                                        onClick={() => handleOpenAssignModal(ot)}
                                      >
                                        Ajustar Plano
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {user.memberTenants?.length > 0 && (
                              <div>
                                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                  <Users className="h-3.5 w-3.5" />
                                  Membro da Equipe em: {user.memberTenants.length}
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {user.memberTenants.map((mt) => (
                                    <div
                                      key={mt.id}
                                      className="border border-border/50 rounded p-2.5 bg-card/60 flex items-center justify-between"
                                    >
                                      <div>
                                        <span className="font-medium text-xs text-foreground">{mt.name}</span>
                                        <p className="text-[11px] text-muted-foreground">
                                          Dono: {mt.ownerName}
                                        </p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 3: TENANTS & ASSINATURAS ──────────────────────────────── */}
        <TabsContent value="tenants" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2 justify-between items-stretch sm:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar tenant por nome, slug ou dono..."
                className="pl-9"
                value={tenantSearch}
                onChange={(e) => setTenantSearch(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant={tenantTypeFilter === 'ALL' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setTenantTypeFilter('ALL')}
              >
                Todas
              </Button>
              <Button
                variant={tenantTypeFilter === 'ACADEMIA' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setTenantTypeFilter('ACADEMIA')}
              >
                Academias
              </Button>
              <Button
                variant={tenantTypeFilter === 'PERSONAL_AUTONOMO' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setTenantTypeFilter('PERSONAL_AUTONOMO')}
              >
                Personais
              </Button>
            </div>
          </div>

          <Card className="border-border/50">
            <CardContent className="p-0">
              {loadingTenants ? (
                <div className="p-6 space-y-3">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : filteredTenants.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  Nenhuma organização encontrada.
                </div>
              ) : (
                <div className="divide-y divide-border/40">
                  {filteredTenants.map((tenant) => {
                    const priceSnapshot = tenant.priceSnapshot
                    const expiresAt = priceSnapshot?.expiresAt
                      ? new Date(priceSnapshot.expiresAt).toLocaleDateString('pt-BR')
                      : null

                    return (
                      <div key={tenant.id} className="p-4 transition hover:bg-muted/20">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          {/* Info */}
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-foreground text-base">
                                {tenant.name}
                              </span>
                              <Badge variant="outline" className="text-xs">
                                {tenant.type}
                              </Badge>
                              {tenant.active ? (
                                <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[10px]">
                                  Ativa
                                </Badge>
                              ) : (
                                <Badge className="bg-red-500/10 text-red-500 border-red-500/20 text-[10px]">
                                  Inativa / Suspensa
                                </Badge>
                              )}
                              {tenant.slug && (
                                <code className="text-xs font-mono text-muted-foreground bg-muted/40 px-1.5 py-0.5 rounded">
                                  /{tenant.slug}
                                </code>
                              )}
                            </div>

                            <p className="text-xs text-muted-foreground">
                              Proprietário: <span className="font-medium text-foreground">{tenant.ownerName}</span> ({tenant.ownerEmail}) • ID: <code className="font-mono text-[11px]">{tenant.id}</code>
                            </p>

                            <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
                              <span>👥 <strong>{tenant.membersCount}</strong> membros</span>
                              <span>🏋️ <strong>{tenant.clientesCount}</strong> alunos</span>
                              {tenant.createdAt && (
                                <span>📅 Criada em {new Date(tenant.createdAt).toLocaleDateString('pt-BR')}</span>
                              )}
                            </div>
                          </div>

                          {/* Plan and Actions */}
                          <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:self-center">
                            {/* Plan Badge / Status */}
                            <div className="border border-border/50 rounded-lg p-2.5 bg-card/60 min-w-[200px]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-muted-foreground uppercase">
                                  Plano Vigente
                                </span>
                                <Badge
                                  className={`text-xs ${
                                    tenant.activePlanKey === 'pro' || tenant.activePlanKey === 'academia_pro'
                                      ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                                      : 'bg-primary/10 text-primary border-primary/20'
                                  }`}
                                >
                                  {tenant.activePlanKey ? tenant.activePlanKey.toUpperCase() : 'SEM PLANO'}
                                </Badge>
                              </div>

                              {priceSnapshot ? (
                                <div className="mt-1 text-xs">
                                  <span className="font-bold text-foreground">
                                    {formatBrlFromCents(
                                      priceSnapshot.finalPriceCents ??
                                        priceSnapshot.basePriceCents ??
                                        priceSnapshot.priceCents
                                    )}
                                  </span>
                                  {priceSnapshot.billingCycle && (
                                    <span className="text-[10px] text-muted-foreground">
                                      {' '}
                                      / {priceSnapshot.billingCycle}
                                    </span>
                                  )}
                                  {expiresAt && (
                                    <p className="text-[10px] text-amber-500 font-medium mt-0.5">
                                      Expira em: {expiresAt}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <p className="text-[10px] text-muted-foreground mt-1">
                                  Sem preço snapshot vinculado
                                </p>
                              )}
                            </div>

                            {/* Active switch & Assign Plan button */}
                            <div className="flex items-center gap-3">
                              <div className="flex flex-col items-center">
                                <span className="text-[10px] text-muted-foreground mb-1">
                                  {tenant.active ? 'Ativo' : 'Suspenso'}
                                </span>
                                <Switch
                                  checked={tenant.active}
                                  onCheckedChange={() => toggleTenantMutation.mutate(tenant.id)}
                                  disabled={toggleTenantMutation.isPending}
                                />
                              </div>

                              <Button
                                size="sm"
                                variant="default"
                                className="gap-1.5"
                                onClick={() => handleOpenAssignModal(tenant)}
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                Alterar Plano
                              </Button>
                            </div>
                          </div>
                        </div>

                        {/* Entitlements preview */}
                        {tenant.entitlements?.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-border/20 flex flex-wrap gap-1.5 items-center">
                            <span className="text-[10px] uppercase font-bold text-muted-foreground">
                              Grants ativos:
                            </span>
                            {tenant.entitlements.map((e) => (
                              <span
                                key={e.featureKey}
                                className="inline-flex items-center gap-1 text-[10px] bg-muted/40 px-2 py-0.5 rounded border border-border/30"
                              >
                                {e.featureKey}:{' '}
                                <strong>{e.limitValue === null || (e.limitValue !== undefined && e.limitValue < 0) ? '∞' : e.limitValue}</strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 4: CATÁLOGO DE PLANOS & PREÇOS ────────────────────────── */}
        <TabsContent value="plans" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Plans List */}
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Crown className="h-4 w-4 text-amber-500" />
                  Planos Cadastrados no Banco
                </CardTitle>
                <CardDescription className="text-xs">
                  Entidades `PlanDocument` definindo limites e features
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {loadingPlans ? (
                  <Skeleton className="h-32 w-full" />
                ) : (
                  plansData?.plans?.map((plan) => (
                    <div
                      key={plan.id}
                      className="border border-border/50 rounded-lg p-3 bg-card/60 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-foreground text-sm">{plan.name}</span>
                          <code className="text-xs font-mono text-muted-foreground">[{plan.id}]</code>
                          {!plan.active && (
                            <Badge variant="outline" className="text-[10px] text-red-500 border-red-500/20">
                              Inativo
                            </Badge>
                          )}
                        </div>
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          Público: {plan.targetType ?? 'UNIVERSAL'}
                        </Badge>
                      </div>
                      {plan.description && (
                        <p className="text-xs text-muted-foreground">{plan.description}</p>
                      )}
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>
                          Base:{' '}
                          <strong className="text-foreground">
                            {formatBrlFromCents(plan.priceCents)}
                          </strong>
                        </span>
                        <span>
                          Vigência: <strong className="text-foreground">{plan.durationDays} dias</strong>
                        </span>
                      </div>
                      {plan.grants && Object.keys(plan.grants).length > 0 && (
                        <div className="pt-1.5 flex flex-wrap gap-1 text-[10px]">
                          {Object.entries(plan.grants).map(([key, val]) => (
                            <span
                              key={key}
                              className="bg-muted/50 px-1.5 py-0.5 rounded text-muted-foreground"
                            >
                              {key}:{' '}
                              <strong>
                                {val === null || val === undefined || val < 0 ? '∞' : String(val)}
                              </strong>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Pricing Tables */}
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" />
                  Tabelas de Preço Dinâmicas (`PlanPriceDocument`)
                </CardTitle>
                <CardDescription className="text-xs">
                  Preços por ciclo de cobrança e regras de desconto associadas
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {loadingPlans ? (
                  <Skeleton className="h-32 w-full" />
                ) : (
                  plansData?.prices?.map((price) => (
                    <div
                      key={price.id}
                      className="border border-border/50 rounded-lg p-3 bg-card/60 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-foreground">
                            {price.name}
                          </span>
                          <span className="text-xs text-muted-foreground font-mono">
                            plano: {price.planId}
                          </span>
                          {!price.active && (
                            <Badge variant="outline" className="text-[10px] text-red-500 border-red-500/20">
                              Inativo
                            </Badge>
                          )}
                        </div>
                        <span className="font-bold text-sm text-emerald-500 shrink-0">
                          {formatBrlFromCents(price.priceCents, price.currency)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Ciclo: <span className="font-medium text-foreground">{price.billingCycle}</span>
                        {(price.validFrom || price.validTo) && (
                          <span className="ml-2">
                            • Validade: {price.validFrom ?? '—'} até {price.validTo ?? '—'}
                          </span>
                        )}
                      </p>
                      {price.discountRules && price.discountRules.length > 0 && (
                        <div className="pt-1">
                          <span className="text-[10px] font-semibold text-amber-500 uppercase">
                            Descontos:
                          </span>
                          {price.discountRules.map((d, i) => {
                            const formattedDiscount =
                              d.type === 'PERCENTAGE'
                                ? typeof d.value === 'number' && !Number.isNaN(d.value)
                                  ? `${d.value}%`
                                  : '—'
                                : formatBrlFromCents(d.value, price.currency)
                            return (
                              <p key={d.id || i} className="text-[11px] text-muted-foreground">
                                • {d.name || d.trigger}: {formattedDiscount} ({d.trigger}
                                {d.couponCode ? ` • Cupom: ${d.couponCode}` : ''}
                                {!d.active ? ' • Inativo' : ''})
                              </p>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* ── MODAL: ATRIBUIR / ALTERAR PLANO DE TENANT ──────────────────── */}
      <Dialog open={assignModalOpen} onOpenChange={setAssignModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              Atribuir ou Alterar Plano do Tenant
            </DialogTitle>
            <DialogDescription className="text-xs">
              Sobrescreve a assinatura de{' '}
              <strong className="text-foreground">{selectedTenantForPlan?.name}</strong>,
              recalculando direitos e cotas imediatamente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-sm">
            {/* Escolha do Plano */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                Selecione o Plano:
              </label>
              <div className="grid grid-cols-2 gap-2">
                {plansData?.plans?.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlanKey(p.id)}
                    className={`p-2.5 rounded-lg border text-left text-xs transition ${
                      selectedPlanKey === p.id
                        ? 'border-primary bg-primary/10 text-primary font-semibold'
                        : 'border-border/60 hover:bg-muted/40 text-foreground'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{p.name}</span>
                      {selectedPlanKey === p.id && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </div>
                    <span className="text-[10px] text-muted-foreground font-mono block mt-0.5">
                      {p.id}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Duração em dias */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                Duração da Vigência (Dias a partir de hoje):
              </label>
              <div className="flex items-center gap-2">
                {[30, 90, 180, 365].map((d) => (
                  <Button
                    key={d}
                    type="button"
                    variant={overrideDays === d ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => setOverrideDays(d)}
                    className="text-xs flex-1"
                  >
                    {d}d
                  </Button>
                ))}
              </div>
              <Input
                type="number"
                placeholder="Ou informe dias personalizados..."
                value={overrideDays}
                onChange={(e) => setOverrideDays(e.target.value === '' ? '' : Number(e.target.value))}
                className="mt-1"
              />
            </div>

            {/* Cupom opcional */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                Cupom de Desconto (Opcional):
              </label>
              <Input
                placeholder="Ex: PROMO50 ou BEMVINDO"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              />
            </div>

            {/* Motivo do ajuste */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                Motivo / Justificativa (Auditoria interna):
              </label>
              <Input
                placeholder="Ex: Liberação promocional, teste de homologação..."
                value={assignReason}
                onChange={(e) => setAssignReason(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssignModalOpen(false)}
              disabled={assignPlanMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleConfirmAssignPlan}
              disabled={assignPlanMutation.isPending}
              className="gap-2"
            >
              {assignPlanMutation.isPending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Confirmar e Ativar Plano
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
