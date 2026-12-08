import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { tenantService } from '@/services/tenant-service'
import { useAuth } from '@/stores/auth'
import { MY_TENANTS_QUERY_KEY } from '@/hooks/use-my-tenants'
import { isValidCnpj } from '@/lib/document-validation'
import type { TenantResponse } from '@/types/tenant'
import {
  Building2,
  FileText,
  Mail,
  Phone,
  MapPin,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'

const criarAcademiaSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nome da academia deve ter no mínimo 2 caracteres')
    .max(120, 'Nome da academia deve ter no máximo 120 caracteres'),
  documentNumber: z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      if (val.length === 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'CNPJ é obrigatório' })
        return
      }
      if (!isValidCnpj(val)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'CNPJ inválido' })
      }
    }),
  razaoSocial: z
    .string()
    .trim()
    .refine((val) => val.length === 0 || (val.length >= 2 && val.length <= 150), {
      message: 'Razão social deve ter entre 2 e 150 caracteres',
    })
    .optional(),
  email: z
    .string()
    .trim()
    .refine((val) => val.length === 0 || z.string().email().safeParse(val).success, {
      message: 'E-mail inválido',
    })
    .optional(),
  telefone: z
    .string()
    .trim()
    .max(20, 'Telefone deve ter no máximo 20 caracteres')
    .optional(),
  endereco: z.string().trim().optional(),
})

type CriarAcademiaInput = z.infer<typeof criarAcademiaSchema>

interface CriarAcademiaFormProps {
  onSuccess?: () => void
}

export function CriarAcademiaForm({ onSuccess }: CriarAcademiaFormProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { applyAuthSession } = useAuth()
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CriarAcademiaInput>({
    resolver: zodResolver(criarAcademiaSchema),
    defaultValues: {
      name: '',
      documentNumber: '',
      razaoSocial: '',
      email: '',
      telefone: '',
      endereco: '',
    },
  })

  async function onSubmit(data: CriarAcademiaInput) {
    setError(null)
    try {
      const payload = {
        name: data.name.trim(),
        documentNumber: data.documentNumber.trim(),
        ...(data.razaoSocial?.trim() ? { razaoSocial: data.razaoSocial.trim() } : {}),
        ...(data.email?.trim() ? { email: data.email.trim() } : {}),
        ...(data.telefone?.trim() ? { telefone: data.telefone.trim() } : {}),
        ...(data.endereco?.trim() ? { endereco: data.endereco.trim() } : {}),
      }

      const { data: res } = await tenantService.onboardingAcademia(payload)
      queryClient.setQueryData<TenantResponse[]>(MY_TENANTS_QUERY_KEY, (prev = []) =>
        prev.some((t) => t.id === res.tenant.id) ? prev : [...prev, res.tenant],
      )
      applyAuthSession(res.auth, res.tenant.id)
      toast.success(`Academia "${res.tenant.name}" criada com sucesso!`)
      onSuccess?.()
      navigate('/', { replace: true })
    } catch (err) {
      if (isAxiosError(err) && err.response?.data) {
        const body = err.response.data as Record<string, unknown>
        const violations = body.violations as Array<{ field: string; message: string }> | undefined
        if (violations?.length) {
          setError(violations[0].message)
        } else {
          setError(String(body.detail ?? body.message ?? 'Não foi possível cadastrar a academia'))
        }
      } else {
        setError('Erro de conexão. Verifique sua rede e tente novamente.')
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="group">
        <label htmlFor="name" className="text-foreground mb-1.5 block text-xs font-semibold">
          Nome da academia ou estúdio <span className="text-destructive">*</span>
        </label>
        <div className="relative">
          <Building2
            size={16}
            className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
          />
          <input
            id="name"
            placeholder="Ex: Studio Movimento, Academia BioFit"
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
          <label htmlFor="documentNumber" className="text-foreground mb-1.5 block text-xs font-semibold">
            CNPJ <span className="text-destructive">*</span>
          </label>
          <div className="relative">
            <FileText
              size={16}
              className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
            />
            <input
              id="documentNumber"
              placeholder="00.000.000/0001-00"
              className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
              {...register('documentNumber')}
            />
          </div>
          {errors.documentNumber && (
            <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
              <AlertCircle size={12} /> {errors.documentNumber.message}
            </p>
          )}
        </div>

        <div className="group">
          <label htmlFor="razaoSocial" className="text-foreground mb-1.5 block text-xs font-semibold">
            Razão Social <span className="text-muted-foreground font-normal">(opcional)</span>
          </label>
          <input
            id="razaoSocial"
            placeholder="Nome empresarial registrado"
            className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border px-3.5 py-2.5 text-sm outline-none ring-0 transition-all focus:ring-2"
            {...register('razaoSocial')}
          />
          {errors.razaoSocial && (
            <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
              <AlertCircle size={12} /> {errors.razaoSocial.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="group">
          <label htmlFor="email" className="text-foreground mb-1.5 block text-xs font-semibold">
            E-mail de contato <span className="text-muted-foreground font-normal">(opcional)</span>
          </label>
          <div className="relative">
            <Mail
              size={16}
              className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
            />
            <input
              id="email"
              type="email"
              placeholder="contato@academia.com"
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

        <div className="group">
          <label htmlFor="telefone" className="text-foreground mb-1.5 block text-xs font-semibold">
            Telefone / WhatsApp <span className="text-muted-foreground font-normal">(opcional)</span>
          </label>
          <div className="relative">
            <Phone
              size={16}
              className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
            />
            <input
              id="telefone"
              placeholder="(11) 99999-9999"
              className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
              {...register('telefone')}
            />
          </div>
          {errors.telefone && (
            <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
              <AlertCircle size={12} /> {errors.telefone.message}
            </p>
          )}
        </div>
      </div>

      <div className="group">
        <label htmlFor="endereco" className="text-foreground mb-1.5 block text-xs font-semibold">
          Endereço completo <span className="text-muted-foreground font-normal">(opcional)</span>
        </label>
        <div className="relative">
          <MapPin
            size={16}
            className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-3 transition-colors"
          />
          <textarea
            id="endereco"
            rows={2}
            placeholder="Rua, número, bairro, cidade - UF"
            className="bg-background text-foreground ring-border focus:ring-primary/30 w-full resize-none rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
            {...register('endereco')}
          />
        </div>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="bg-primary text-primary-foreground hover:bg-primary/90 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold shadow-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
      >
        {isSubmitting ? (
          <span className="flex items-center gap-2">
            <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Cadastrando academia...
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            Criar academia e continuar
          </span>
        )}
      </button>
    </form>
  )
}
