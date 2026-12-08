import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import {
  Building2,
  UserCheck,
  FileText,
  Phone,
  Mail,
  MapPin,
  AlertCircle,
  CheckCircle,
  Loader2,
  Pencil,
  X,
} from 'lucide-react'
import { PageLayout } from '@/components/layout/page-layout'
import { BackButton } from '@/components/ui/back-button'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Can } from '@/components/auth/can'
import { useAuth } from '@/stores/auth'
import { tenantService } from '@/services/tenant-service'
import { MY_TENANTS_QUERY_KEY } from '@/hooks/use-my-tenants'
import { TenantInvitesSection } from './components/tenant-invites-section'

const tenantUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Nome é obrigatório'),
  documentNumber: z.string().trim().optional(),
  razaoSocial: z.string().trim().optional(),
  email: z
    .string()
    .trim()
    .refine((val) => val.length === 0 || z.string().email().safeParse(val).success, {
      message: 'E-mail inválido',
    })
    .optional(),
  phone: z.string().trim().optional(),
  address: z
    .object({
      rua: z.string().trim().optional(),
      numero: z.string().trim().optional(),
      cidade: z.string().trim().optional(),
      estado: z.string().trim().optional(),
      cep: z.string().trim().optional(),
    })
    .optional(),
})

type TenantUpdateFormInput = z.infer<typeof tenantUpdateSchema>

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('pt-BR')
}

function formatFeatureKey(key: string): string {
  return key
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/(^|\s)\S/g, (letter) => letter.toUpperCase())
}

export function MinhaAcademiaPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { activeAcademiaId } = useAuth()
  const [editando, setEditando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const tenantQueryKey = ['tenant', activeAcademiaId] as const

  const {
    data: tenant,
    isLoading,
    error: loadError,
  } = useQuery({
    queryKey: tenantQueryKey,
    queryFn: async () => {
      const { data } = await tenantService.getById(activeAcademiaId!)
      return data
    },
    enabled: !!activeAcademiaId,
    retry: false,
  })

  const updateMutation = useMutation({
    mutationFn: (payload: TenantUpdateFormInput) => {
      const addr = payload.address
      const hasAddress =
        addr && Object.values(addr).some((v) => typeof v === 'string' && v.trim().length > 0)

      return tenantService.update(activeAcademiaId!, {
        name: payload.name,
        type: tenant?.type,
        documentNumber: payload.documentNumber || undefined,
        razaoSocial: payload.razaoSocial || undefined,
        email: payload.email || undefined,
        phone: payload.phone || undefined,
        address: hasAddress ? addr : undefined,
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: tenantQueryKey })
      await queryClient.invalidateQueries({ queryKey: MY_TENANTS_QUERY_KEY })
      toast.success('Organização atualizada com sucesso!')
      setEditando(false)
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TenantUpdateFormInput>({
    resolver: zodResolver(tenantUpdateSchema),
  })

  useEffect(() => {
    setEditando(false)
    setError(null)
  }, [activeAcademiaId])

  useEffect(() => {
    if (tenant) {
      reset({
        name: tenant.name,
        razaoSocial: tenant.razaoSocial ?? '',
        documentNumber: tenant.documentNumber ?? '',
        email: tenant.contact?.email ?? '',
        phone: tenant.contact?.phone ?? '',
        address: tenant.contact?.address
          ? {
              rua: tenant.contact.address.rua ?? '',
              numero: tenant.contact.address.numero ?? '',
              cidade: tenant.contact.address.cidade ?? '',
              estado: tenant.contact.address.estado ?? '',
              cep: tenant.contact.address.cep ?? '',
            }
          : undefined,
      })
    }
  }, [tenant, reset])

  async function onSubmit(data: TenantUpdateFormInput) {
    setError(null)
    try {
      await updateMutation.mutateAsync(data)
    } catch (err) {
      if (isAxiosError(err) && err.response?.data) {
        const body = err.response.data as Record<string, unknown>
        setError(String(body.detail ?? body.message ?? 'Erro ao atualizar'))
      } else {
        setError('Erro de conexão. Tente novamente.')
      }
    }
  }

  if (isLoading) {
    return (
      <PageLayout
        header={
          <div className="flex items-center gap-3">
            <BackButton onClick={() => navigate(-1)} />
            <h1 className="text-primary-foreground text-xl font-bold">Minha Academia</h1>
          </div>
        }
      >
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="text-muted-foreground animate-spin" />
        </div>
      </PageLayout>
    )
  }

  if (!activeAcademiaId || loadError || !tenant) {
    return (
      <PageLayout
        header={
          <div className="flex items-center gap-3">
            <BackButton onClick={() => navigate(-1)} />
            <h1 className="text-primary-foreground text-xl font-bold">Minha Academia</h1>
          </div>
        }
      >
        <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
          <div className="bg-muted flex size-14 items-center justify-center rounded-2xl">
            <Building2 size={24} className="text-muted-foreground" />
          </div>
          <div>
            <p className="text-foreground text-sm font-semibold">Nenhum espaço ativo selecionado</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Você ainda não possui uma academia ou espaço de personal vinculado.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition-all"
            >
              Configurar espaço de trabalho
            </button>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted/50"
            >
              Voltar
            </button>
          </div>
        </div>
      </PageLayout>
    )
  }

  const isPersonal = tenant.type === 'PERSONAL_AUTONOMO'
  const TypeIcon = isPersonal ? UserCheck : Building2
  const address = tenant.contact?.address
  const hasAddressDetails = Boolean(
    address && (address.rua || address.cidade || address.estado || address.cep),
  )
  const entitlements = tenant.tenantEntitlements ?? []
  const usageEntries = Object.entries(tenant.usageCounters ?? {})
  const price = tenant.priceSnapshot
  const planFeatures = new Map<
    string,
    { limitValue?: number | null; source?: string; used?: number; periodStart?: string | null }
  >()
  entitlements.forEach((entitlement) => {
    planFeatures.set(entitlement.featureKey, {
      limitValue: entitlement.limitValue,
      source: entitlement.source,
    })
  })
  usageEntries.forEach(([featureKey, counter]) => {
    planFeatures.set(featureKey, {
      ...planFeatures.get(featureKey),
      used: counter.used,
      periodStart: counter.periodStart,
    })
  })
  const hasPlanDetails = planFeatures.size > 0 || Boolean(price)

  return (
    <PageLayout
      header={
        <div className="flex items-center gap-3">
          <BackButton onClick={() => navigate(-1)} />
          <h1 className="text-primary-foreground flex-1 text-xl font-bold">
            {isPersonal ? 'Meu Espaço de Personal' : 'Minha Academia'}
          </h1>
          <Can perm="ACADEMIAS_ATUALIZAR">
            <button
              type="button"
              onClick={() => setEditando(!editando)}
              className="bg-muted flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/80"
            >
              {editando ? <X size={16} /> : <Pencil size={16} />}
              {editando ? 'Cancelar' : 'Editar'}
            </button>
          </Can>
        </div>
      }
    >
      {editando ? (
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div className="rounded-2xl border border-border/60 bg-background p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <TypeIcon size={16} className="text-primary shrink-0" />
              <p className="text-foreground text-sm font-semibold">
                {isPersonal ? 'Dados do espaço de personal' : 'Dados da academia'}
              </p>
            </div>

            <div className="group mb-4">
              <label htmlFor="name" className="text-foreground mb-1.5 block text-sm font-medium">
                Nome
              </label>
              <div className="relative">
                <TypeIcon
                  size={16}
                  className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                />
                <input
                  id="name"
                  className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                  {...register('name')}
                />
              </div>
              {errors.name && (
                <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
                  <AlertCircle size={12} /> {errors.name.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="group">
                <label
                  htmlFor="documentNumber"
                  className="text-foreground mb-1.5 block text-sm font-medium"
                >
                  CNPJ / Documento
                </label>
                <div className="relative">
                  <FileText
                    size={16}
                    className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                  />
                  <input
                    id="documentNumber"
                    className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                    {...register('documentNumber')}
                  />
                </div>
              </div>
              <div className="group">
                <label htmlFor="phone" className="text-foreground mb-1.5 block text-sm font-medium">
                  Telefone
                </label>
                <div className="relative">
                  <Phone
                    size={16}
                    className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                  />
                  <input
                    id="phone"
                    className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                    {...register('phone')}
                  />
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="group">
                <label
                  htmlFor="razaoSocial"
                  className="text-foreground mb-1.5 block text-sm font-medium"
                >
                  Razão social
                </label>
                <div className="relative">
                  <FileText
                    size={16}
                    className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                  />
                  <input
                    id="razaoSocial"
                    className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                    {...register('razaoSocial')}
                  />
                </div>
              </div>

              <div className="group">
                <label htmlFor="email" className="text-foreground mb-1.5 block text-sm font-medium">
                  E-mail
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                  />
                  <input
                    id="email"
                    type="email"
                    className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                    {...register('email')}
                  />
                </div>
                {errors.email && (
                  <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
                    <AlertCircle size={12} /> {errors.email.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border/60 bg-background p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <MapPin size={16} className="text-primary shrink-0" />
              <p className="text-foreground text-sm font-semibold">Endereço</p>
            </div>

            <div className="group mb-3">
              <label htmlFor="address.rua" className="text-foreground mb-1.5 block text-sm font-medium">
                Rua
              </label>
              <div className="relative">
                <MapPin
                  size={16}
                  className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                />
                <input
                  id="address.rua"
                  className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                  {...register('address.rua')}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="group">
                <label
                  htmlFor="address.numero"
                  className="text-foreground mb-1.5 block text-sm font-medium"
                >
                  Número
                </label>
                <input
                  id="address.numero"
                  className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 px-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                  {...register('address.numero')}
                />
              </div>
              <div className="group">
                <label
                  htmlFor="address.cidade"
                  className="text-foreground mb-1.5 block text-sm font-medium"
                >
                  Cidade
                </label>
                <input
                  id="address.cidade"
                  className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 px-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                  {...register('address.cidade')}
                />
              </div>
              <div className="group">
                <label
                  htmlFor="address.estado"
                  className="text-foreground mb-1.5 block text-sm font-medium"
                >
                  Estado
                </label>
                <input
                  id="address.estado"
                  className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 px-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                  {...register('address.estado')}
                />
              </div>
              <div className="group">
                <label htmlFor="address.cep" className="text-foreground mb-1.5 block text-sm font-medium">
                  CEP
                </label>
                <input
                  id="address.cep"
                  className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 px-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                  {...register('address.cep')}
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-destructive/10 text-destructive flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm">
              <AlertCircle size={16} className="shrink-0" />
              {error}
            </div>
          )}

          <Button type="submit" disabled={isSubmitting || updateMutation.isPending} className="w-full">
            {isSubmitting || updateMutation.isPending ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 size={16} className="animate-spin" />
                Salvando...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <CheckCircle size={16} />
                Salvar alterações
              </span>
            )}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-6">
          <section className="flex items-center gap-4">
            <div className="bg-muted flex size-16 shrink-0 items-center justify-center rounded-2xl">
              <TypeIcon size={28} className="text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">
                  {isPersonal ? 'Personal Autônomo' : 'Academia'}
                </Badge>
                {tenant.activePlanKey && (
                  <Badge variant="outline">Plano: {tenant.activePlanKey}</Badge>
                )}
              </div>
              <h2 className="text-foreground mt-1 truncate text-3xl font-black tracking-tight">
                {tenant.name}
              </h2>
              {tenant.documentNumber && (
                <p className="text-muted-foreground mt-1 text-xs">
                  CNPJ / Doc: {tenant.documentNumber}
                </p>
              )}
            </div>
          </section>

          <div className="flex flex-col divide-y divide-foreground/5">
            {tenant.razaoSocial && (
              <div className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.14em]">
                  Razão social
                </span>
                <span className="text-foreground text-right text-sm font-semibold">
                  {tenant.razaoSocial}
                </span>
              </div>
            )}
            {tenant.contact?.email && (
              <div className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.14em]">
                  E-mail
                </span>
                <span className="text-foreground text-sm font-semibold">
                  {tenant.contact.email}
                </span>
              </div>
            )}
            {tenant.contact?.phone && (
              <div className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.14em]">
                  Telefone
                </span>
                <span className="text-foreground text-sm font-semibold">
                  {tenant.contact.phone}
                </span>
              </div>
            )}
            {hasAddressDetails && address && (
              <div className="flex items-start justify-between gap-4 py-3.5">
                <span className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.14em]">
                  Endereço
                </span>
                <span className="text-foreground text-right text-sm font-semibold">
                  {address.rua}
                  {address.numero ? `, ${address.numero}` : ''}
                  {(address.cidade || address.estado) && (
                    <>
                      <br />
                      {[address.cidade, address.estado].filter(Boolean).join(' — ')}
                    </>
                  )}
                  {address.cep && (
                    <>
                      <br />
                      CEP: {address.cep}
                    </>
                  )}
                </span>
              </div>
            )}
          </div>

          {hasPlanDetails && (
            <section className="flex flex-col gap-3 border-t border-border/60 pt-5">
              <div>
                <h3 className="text-foreground text-base font-black tracking-tight">Plano e uso</h3>
                <p className="text-muted-foreground text-xs">
                  Entitlements do plano, consumo do ciclo e preço vigente.
                </p>
              </div>

              {price && (
                <div className="flex flex-col divide-y divide-foreground/5">
                  <div className="flex items-center justify-between gap-4 py-3.5">
                    <span className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.14em]">
                      Preço vigente
                    </span>
                    <span className="text-foreground text-right text-sm font-semibold">
                      {formatCents(price.finalPriceCents)}
                      <span className="text-muted-foreground font-normal">
                        {' '}
                        / {price.billingCycle.toLowerCase()}
                      </span>
                    </span>
                  </div>
                  {price.discountCentsApplied > 0 && (
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <span className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.14em]">
                        Desconto
                      </span>
                      <span className="text-foreground text-right text-sm font-semibold">
                        {formatCents(price.discountCentsApplied)}
                        {price.appliedDiscountRuleName ? ` · ${price.appliedDiscountRuleName}` : ''}
                      </span>
                    </div>
                  )}
                  {price.expiresAt && (
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <span className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.14em]">
                        Renova em
                      </span>
                      <span className="text-foreground text-right text-sm font-semibold">
                        {formatDate(price.expiresAt)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {planFeatures.size > 0 && (
                <div className="flex flex-col divide-y divide-foreground/5">
                  {Array.from(planFeatures.entries()).map(([featureKey, feature]) => {
                    const usage =
                      feature.limitValue === null || feature.limitValue === undefined
                        ? `${feature.used ?? 0} usados`
                        : `${feature.used ?? 0} / ${feature.limitValue}`
                    return (
                      <div key={featureKey} className="flex items-center justify-between gap-4 py-3.5">
                        <div className="min-w-0">
                          <p className="text-foreground text-sm font-semibold">
                            {formatFeatureKey(featureKey)}
                          </p>
                          {feature.source && (
                            <p className="text-muted-foreground text-[10px] font-semibold uppercase tracking-[0.14em]">
                              {feature.source}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-foreground text-sm font-semibold">{usage}</p>
                          {feature.periodStart && (
                            <p className="text-muted-foreground text-[10px]">
                              Ciclo desde {formatDate(feature.periodStart)}
                            </p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          <Can perm="ACADEMIAS_ATUALIZAR">
            <TenantInvitesSection tenantId={tenant.id} />
          </Can>
        </div>
      )}
    </PageLayout>
  )
}
