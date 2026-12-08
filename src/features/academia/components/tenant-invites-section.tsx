import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { Copy, Plus, Ticket, Trash2, Loader2, X, AlertCircle, CheckCircle2 } from 'lucide-react'
import { tenantService } from '@/services/tenant-service'
import { unwrapPage } from '@/lib/pagination'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { TenantInviteResponse } from '@/types/tenant'

interface TenantInvitesSectionProps {
  tenantId: string
}

const ROLE_LABELS: Record<string, string> = {
  role_evaluator: 'Avaliador',
  role_employee: 'Funcionário',
  role_admin: 'Administrador',
}

function resolveInviteStatus(invite: TenantInviteResponse): {
  label: string
  variant: 'default' | 'secondary' | 'destructive' | 'outline'
} {
  if (!invite.active) {
    return { label: 'Revogado', variant: 'destructive' }
  }
  if (invite.usedCount >= invite.maxUses) {
    return { label: 'Esgotado', variant: 'secondary' }
  }
  if (new Date(invite.expiresAt).getTime() <= Date.now()) {
    return { label: 'Expirado', variant: 'outline' }
  }
  return { label: 'Ativo', variant: 'default' }
}

function formatDatePtBr(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function TenantInvitesSection({ tenantId }: TenantInvitesSectionProps) {
  const queryClient = useQueryClient()
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [roleId, setRoleId] = useState('role_evaluator')
  const [maxUses, setMaxUses] = useState(1)
  const [expiresInHours, setExpiresInHours] = useState(72)
  const [formError, setFormError] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const invitesQueryKey = ['tenant-invites', tenantId] as const

  const { data: invites = [], isLoading } = useQuery({
    queryKey: invitesQueryKey,
    queryFn: async () => {
      const { data } = await tenantService.listInvites(tenantId)
      return unwrapPage(data)
    },
    enabled: !!tenantId,
    retry: false,
  })

  const createMutation = useMutation({
    mutationFn: () =>
      tenantService.createInvite(tenantId, {
        roleId,
        maxUses,
        expiresInHours,
      }),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: invitesQueryKey })
      toast.success(`Código de convite ${res.data.code} gerado com sucesso!`)
      setShowCreateForm(false)
      setFormError(null)
    },
    onError: (err) => {
      if (isAxiosError(err) && err.response?.data) {
        const body = err.response.data as Record<string, unknown>
        setFormError(String(body.detail ?? body.message ?? 'Não foi possível gerar o convite'))
      } else {
        setFormError('Erro ao gerar o convite. Verifique sua conexão.')
      }
    },
  })

  const revokeMutation = useMutation({
    mutationFn: (inviteId: string) => tenantService.revokeInvite(tenantId, inviteId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: invitesQueryKey })
      toast.success('Convite revogado com sucesso.')
    },
    onError: () => {
      toast.error('Não foi possível revogar o convite.')
    },
  })

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    if (!Number.isFinite(maxUses) || maxUses < 1 || maxUses > 1000) {
      setFormError('O limite de usos deve estar entre 1 e 1000.')
      return
    }
    createMutation.mutate()
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard?.writeText(code)
      setCopiedCode(code)
      toast.success(`Código ${code} copiado!`)
      setTimeout(() => setCopiedCode(null), 2500)
    } catch {
      toast.error('Não foi possível copiar o código.')
    }
  }

  return (
    <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-4">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-xl">
            <Ticket size={20} />
          </div>
          <div>
            <h3 className="text-foreground text-sm font-bold">Convites da Equipe</h3>
            <p className="text-muted-foreground text-xs">
              Compartilhe códigos para novos professores, avaliadores e gestores
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          variant={showCreateForm ? 'outline' : 'default'}
          onClick={() => {
            setFormError(null)
            setShowCreateForm((prev) => !prev)
          }}
          className="gap-1.5"
        >
          {showCreateForm ? (
            <>
              <X size={14} />
              Fechar formulário
            </>
          ) : (
            <>
              <Plus size={14} />
              Gerar convite
            </>
          )}
        </Button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="bg-muted/40 border border-primary/20 space-y-4 rounded-xl p-4.5 transition-all"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="inviteRoleId" className="text-foreground mb-1 block text-xs font-semibold">
                Papel na equipe
              </label>
              <select
                id="inviteRoleId"
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                className="bg-background text-foreground border-border/80 focus:ring-primary/30 w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none transition-all focus:ring-2"
              >
                <option value="role_evaluator">Avaliador (avaliações e alunos)</option>
                <option value="role_employee">Funcionário (operacional)</option>
                <option value="role_admin">Administrador (gestão completa)</option>
              </select>
            </div>

            <div>
              <label htmlFor="inviteMaxUses" className="text-foreground mb-1 block text-xs font-semibold">
                Limite de usos
              </label>
              <input
                id="inviteMaxUses"
                type="number"
                min={1}
                max={1000}
                value={maxUses}
                onChange={(e) => setMaxUses(Number(e.target.value))}
                className="bg-background text-foreground border-border/80 focus:ring-primary/30 w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none transition-all focus:ring-2"
              />
            </div>

            <div>
              <label htmlFor="inviteExpiresInHours" className="text-foreground mb-1 block text-xs font-semibold">
                Validade do convite
              </label>
              <select
                id="inviteExpiresInHours"
                value={expiresInHours}
                onChange={(e) => setExpiresInHours(Number(e.target.value))}
                className="bg-background text-foreground border-border/80 focus:ring-primary/30 w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none transition-all focus:ring-2"
              >
                <option value={24}>24 horas (1 dia)</option>
                <option value={72}>72 horas (3 dias - recomendado)</option>
                <option value={168}>7 dias (1 semana)</option>
                <option value={720}>30 dias (1 mês)</option>
              </select>
            </div>
          </div>

          {formError && (
            <div className="bg-destructive/10 text-destructive flex items-center gap-2 rounded-xl px-3 py-2 text-xs">
              <AlertCircle size={14} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowCreateForm(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={createMutation.isPending} className="gap-1.5">
              {createMutation.isPending ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Gerando convite...
                </>
              ) : (
                'Criar convite'
              )}
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : invites.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/60 py-8 text-center space-y-1.5">
          <Ticket size={24} className="mx-auto text-muted-foreground/60" />
          <p className="text-foreground text-xs font-semibold">
            Nenhum convite gerado ainda
          </p>
          <p className="text-muted-foreground text-[11px] max-w-sm mx-auto">
            Gere um código de convite para que novos avaliadores e membros possam ingressar nesta equipe sem necessidade de aprovação manual.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {invites.map((invite) => {
            const status = resolveInviteStatus(invite)
            const roleLabel = ROLE_LABELS[invite.roleId] ?? invite.roleId

            return (
              <div
                key={invite.id}
                className="border-border/60 bg-muted/20 hover:bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-foreground font-mono text-sm font-bold tracking-wider bg-background border border-border/70 px-2.5 py-0.5 rounded-lg shadow-2xs">
                      {invite.code}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Copiar código ${invite.code}`}
                      onClick={() => handleCopyCode(invite.code)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {copiedCode === invite.code ? (
                        <CheckCircle2 size={13} className="text-primary" />
                      ) : (
                        <Copy size={13} />
                      )}
                    </Button>
                    <Badge variant="secondary" className="font-medium">
                      {roleLabel}
                    </Badge>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                  <p className="text-muted-foreground text-[11px]">
                    {invite.usedCount} de {invite.maxUses} {invite.maxUses === 1 ? 'uso' : 'usos'} utilizados • Expira em{' '}
                    {formatDatePtBr(invite.expiresAt)}
                  </p>
                </div>

                {invite.active && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={revokeMutation.isPending}
                    onClick={() => revokeMutation.mutate(invite.id)}
                    className="text-xs text-muted-foreground hover:text-destructive hover:border-destructive/30"
                  >
                    <Trash2 size={13} />
                    Revogar
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
