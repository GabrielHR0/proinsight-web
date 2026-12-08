import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchAllUsers, toggleUserActive } from './api'
import type { AdminUser } from './types'
import {
  Users,
  Search,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  Lock,
  Unlock,
  Building2,
  RefreshCw
} from 'lucide-react'
import { toast } from 'sonner'

export function AdminUsersPage() {
  const queryClient = useQueryClient()
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')

  const { data: users = [], isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['admin-users'],
    queryFn: fetchAllUsers,
    staleTime: 1000 * 30,
  })

  const toggleMutation = useMutation({
    mutationFn: toggleUserActive,
    onSuccess: (updated) => {
      queryClient.setQueryData<AdminUser[]>(['admin-users'], (prev = []) =>
        prev.map(u => (u.id === updated.id ? updated : u))
      )
      toast.success(
        updated.active
          ? `Usuário ${updated.userName} reativado com sucesso.`
          : `Usuário ${updated.userName} desativado.`
      )
    },
    onError: () => {
      toast.error('Erro ao alterar status do usuário.')
    },
  })

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.cref && u.cref.toLowerCase().includes(searchTerm.toLowerCase()))

    const matchesStatus =
      statusFilter === 'ALL'
        ? true
        : statusFilter === 'ACTIVE'
        ? u.active
        : !u.active

    return matchesSearch && matchesStatus
  })

  const totalUsers = users.length
  const activeUsers = users.filter(u => u.active).length
  const crefUsers = users.filter(u => !!u.cref).length

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Confidencial */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border/60 pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-400">
            <ShieldAlert size={14} className="text-amber-400" />
            Console Restrita • Super Admin
          </div>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            Gestão Global de Usuários
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Visão irrestrita de todas as contas, identidades e permissões registradas na plataforma.
          </p>
        </div>

        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card px-4 py-2 text-xs font-semibold text-foreground transition-all hover:bg-muted active:scale-95 disabled:opacity-50"
        >
          <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
          Atualizar Lista
        </button>
      </div>

      {/* Métricas Hero */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Total de Usuários
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
              {totalUsers}
            </span>
            <Users size={18} className="text-muted-foreground" />
          </div>
        </div>

        <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Contas Ativas
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-primary sm:text-4xl">
              {activeUsers}
            </span>
            <CheckCircle2 size={18} className="text-primary" />
          </div>
        </div>

        <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Profissionais CREF
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
              {crefUsers}
            </span>
            <ShieldCheck size={18} className="text-muted-foreground" />
          </div>
        </div>
      </div>

      {/* Controles de Filtro e Busca */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Buscar por nome, e-mail ou CREF..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border border-border/80 bg-card py-2 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-border/70 bg-card p-1 text-xs">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
              statusFilter === 'ALL'
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Todos ({totalUsers})
          </button>
          <button
            onClick={() => setStatusFilter('ACTIVE')}
            className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
              statusFilter === 'ACTIVE'
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Ativos ({activeUsers})
          </button>
          <button
            onClick={() => setStatusFilter('INACTIVE')}
            className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
              statusFilter === 'INACTIVE'
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Inativos ({totalUsers - activeUsers})
          </button>
        </div>
      </div>

      {/* Tabela Editorial de Usuários */}
      <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground">
            <RefreshCw size={28} className="animate-spin text-primary" />
            <p className="mt-3 text-sm">Carregando usuários do sistema...</p>
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-destructive">
            Não foi possível carregar os usuários. Verifique se possui permissão de Super Admin.
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <Users size={32} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm font-semibold">Nenhum usuário encontrado</p>
            <p className="text-xs">Tente ajustar seus termos de busca ou filtros.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border/60 bg-muted/40 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <tr>
                  <th className="py-3.5 pl-6 pr-4">Identidade</th>
                  <th className="px-4 py-3.5">E-mail</th>
                  <th className="px-4 py-3.5">CREF / Registro</th>
                  <th className="px-4 py-3.5">Tenants / Contextos</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Cadastro</th>
                  <th className="py-3.5 pl-4 pr-6 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filteredUsers.map((u) => {
                  const initials = (u.userName || 'U')
                    .slice(0, 2)
                    .toUpperCase()
                  const isSuper = Object.values(u.academiaRoles || {})
                    .flat()
                    .includes('super_admin_role')

                  return (
                    <tr
                      key={u.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      {/* Identidade */}
                      <td className="py-4 pl-6 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                            {initials}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-foreground">
                                {u.userName}
                              </span>
                              {isSuper && (
                                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-500">
                                  SUPER
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-mono text-muted-foreground/80">
                              {u.id}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* E-mail */}
                      <td className="px-4 py-4 text-sm font-medium text-foreground">
                        {u.email}
                      </td>

                      {/* CREF */}
                      <td className="px-4 py-4">
                        {u.cref ? (
                          <span className="font-mono text-xs font-semibold text-foreground">
                            {u.cref}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>

                      {/* Tenants */}
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-1">
                          {u.tenantIds && u.tenantIds.length > 0 ? (
                            u.tenantIds.map((tid) => (
                              <span
                                key={tid}
                                className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-muted/40 px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
                              >
                                <Building2 size={10} />
                                {tid.length > 12 ? tid.slice(0, 10) + '…' : tid}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-muted-foreground">Sem tenants</span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4">
                        {u.active ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 size={12} />
                            Ativo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-neutral-500/15 px-2.5 py-1 text-xs font-semibold text-neutral-500">
                            <XCircle size={12} />
                            Inativo
                          </span>
                        )}
                      </td>

                      {/* Cadastro */}
                      <td className="px-4 py-4 text-xs text-muted-foreground">
                        <div className="inline-flex items-center gap-1">
                          <Calendar size={12} />
                          {u.createdAt
                            ? new Date(u.createdAt).toLocaleDateString('pt-BR')
                            : '—'}
                        </div>
                      </td>

                      {/* Ação */}
                      <td className="py-4 pl-4 pr-6 text-right">
                        <button
                          onClick={() => toggleMutation.mutate(u.id)}
                          disabled={toggleMutation.isPending}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 disabled:opacity-50 ${
                            u.active
                              ? 'border-neutral-200 text-neutral-600 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-neutral-800 dark:text-neutral-400 dark:hover:bg-red-950/30 dark:hover:text-red-400'
                              : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                          }`}
                        >
                          {u.active ? (
                            <>
                              <Lock size={12} />
                              Bloquear
                            </>
                          ) : (
                            <>
                              <Unlock size={12} />
                              Ativar
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
