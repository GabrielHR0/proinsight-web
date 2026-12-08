import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { useMyTenants, MY_TENANTS_QUERY_KEY } from '@/hooks/use-my-tenants'
import { tenantService } from '@/services/tenant-service'
import { unwrapPage } from '@/lib/pagination'
import { setExploreFirstDismissed } from '@/lib/onboarding-storage'
import type { TenantResponse } from '@/types/tenant'
import { CriarAcademiaForm } from './criar-academia-form'
import {
  Building2,
  UserCheck,
  Ticket,
  Compass,
  LogOut,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Sparkles,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'

type Step = 'choose' | 'academia' | 'personal' | 'invite'

function extractErrorMessage(err: unknown, fallback: string): string {
  if (isAxiosError(err) && err.response?.data) {
    const body = err.response.data as Record<string, unknown>
    const violations = body.violations as Array<{ field: string; message: string }> | undefined
    if (violations?.length) {
      return violations[0].message
    }
    return String(body.detail ?? body.message ?? fallback)
  }
  return fallback
}

const gradientStyle = {
  backgroundColor: 'var(--muted)',
  backgroundImage:
    'radial-gradient(ellipse at 10% 30%, rgba(90,161,127,0.4) 0%, transparent 50%), radial-gradient(ellipse at 90% 70%, rgba(90,161,127,0.3) 0%, transparent 45%), radial-gradient(ellipse at 50% 10%, rgba(90,161,127,0.15) 0%, transparent 40%)',
  backgroundSize: '200% 200%',
  animation: 'bg-drift 20s ease-in-out infinite',
} as const

export function OnboardingPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, logout, applyAuthSession, switchAcademia } = useAuth()
  const { data: rawTenants } = useMyTenants()
  const tenants = unwrapPage(rawTenants)

  const [step, setStep] = useState<Step>('choose')
  const [personalName, setPersonalName] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleBackToChoose() {
    setError(null)
    setStep('choose')
  }

  async function handlePersonalSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const trimmed = personalName.trim()
    if (trimmed.length === 1) {
      setError('O nome do espaço deve ter pelo menos 2 caracteres.')
      return
    }

    setSubmitting(true)
    try {
      const { data: res } = await tenantService.onboardingPersonal(
        trimmed ? { name: trimmed } : undefined,
      )
      queryClient.setQueryData<TenantResponse[]>(MY_TENANTS_QUERY_KEY, (prev = []) =>
        prev.some((t) => t.id === res.tenant.id) ? prev : [...prev, res.tenant],
      )
      applyAuthSession(res.auth, res.tenant.id)
      toast.success(`Espaço "${res.tenant.name}" criado com sucesso!`)
      navigate('/', { replace: true })
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao criar seu espaço de personal trainer.'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleInviteSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const code = inviteCode.trim().toUpperCase()
    if (!code) {
      setError('Por favor, informe o código do convite.')
      return
    }

    setSubmitting(true)
    try {
      const { data: res } = await tenantService.joinByInvite(code)
      queryClient.setQueryData<TenantResponse[]>(MY_TENANTS_QUERY_KEY, (prev = []) =>
        prev.some((t) => t.id === res.tenant.id) ? prev : [...prev, res.tenant],
      )
      applyAuthSession(res.auth, res.tenant.id)
      toast.success(`Você entrou na equipe de "${res.tenant.name}"!`)
      navigate('/', { replace: true })
    } catch (err) {
      setError(extractErrorMessage(err, 'Código de convite inválido, expirado ou esgotado.'))
    } finally {
      setSubmitting(false)
    }
  }

  function handleExploreFirst() {
    if (user?.id) {
      setExploreFirstDismissed(user.id)
    }
    switchAcademia(null)
    navigate('/', { replace: true })
  }

  if (step === 'academia') {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-8" style={gradientStyle}>
        <div className="w-full max-w-lg">
          <div className="bg-background/90 rounded-2xl p-6 md:p-8 shadow-xl border border-border/60 backdrop-blur-xl">
            <button
              type="button"
              onClick={handleBackToChoose}
              className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
            >
              <ArrowLeft size={15} />
              Voltar para as opções
            </button>
            <div className="mb-2 flex items-center gap-3">
              <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl">
                <Building2 size={20} />
              </div>
              <div>
                <h2 className="text-foreground text-lg font-bold">Criar Academia ou Estúdio</h2>
                <p className="text-muted-foreground text-xs">
                  Configure o espaço físico para gerenciar avaliações e equipe
                </p>
              </div>
            </div>
            <p className="text-muted-foreground mb-6 text-xs leading-relaxed border-b border-border/40 pb-4">
              Preencha os dados principais do seu espaço. Você poderá cadastrar professores, emitir laudos e organizar horários.
            </p>
            <CriarAcademiaForm />
          </div>
        </div>
      </div>
    )
  }

  if (step === 'personal') {
    const defaultPersonalPlaceholder = `Personal ${user?.userName ?? ''}`.trim() || 'Minha Consultoria'

    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-8" style={gradientStyle}>
        <div className="w-full max-w-md">
          <div className="bg-background/90 rounded-2xl p-6 md:p-8 shadow-xl border border-border/60 backdrop-blur-xl">
            <button
              type="button"
              onClick={handleBackToChoose}
              className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
            >
              <ArrowLeft size={15} />
              Voltar para as opções
            </button>
            <div className="mb-2 flex items-center gap-3">
              <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl">
                <UserCheck size={20} />
              </div>
              <div>
                <h2 className="text-foreground text-lg font-bold">Seu Espaço de Personal Trainer</h2>
                <p className="text-muted-foreground text-xs">
                  Atendimento direto aos seus alunos
                </p>
              </div>
            </div>
            <p className="text-muted-foreground mb-6 text-xs leading-relaxed border-b border-border/40 pb-4">
              Crie seu ambiente exclusivo de avaliações físicas. Você poderá cadastrar alunos, salvar relatórios e emitir laudos com sua assinatura profissional.
            </p>

            <form onSubmit={handlePersonalSubmit} noValidate className="space-y-4">
              <div className="group">
                <label htmlFor="personalName" className="text-foreground mb-1.5 block text-xs font-semibold">
                  Nome do espaço <span className="text-muted-foreground font-normal">(ou consultoria - opcional)</span>
                </label>
                <input
                  id="personalName"
                  value={personalName}
                  onChange={(e) => setPersonalName(e.target.value)}
                  placeholder={`Ex: ${defaultPersonalPlaceholder}`}
                  className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border px-3.5 py-2.5 text-sm outline-none ring-0 transition-all focus:ring-2"
                />
                <p className="text-muted-foreground mt-1.5 text-[11px]">
                  Se deixar em branco, usaremos &ldquo;{defaultPersonalPlaceholder}&rdquo;. Você pode alterar a qualquer momento.
                </p>
              </div>

              {error && (
                <div className="bg-destructive/10 text-destructive flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="bg-primary text-primary-foreground hover:bg-primary/90 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold shadow-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
              >
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Criando seu espaço...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <CheckCircle2 size={16} />
                    Criar espaço
                  </span>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  if (step === 'invite') {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-8" style={gradientStyle}>
        <div className="w-full max-w-md">
          <div className="bg-background/90 rounded-2xl p-6 md:p-8 shadow-xl border border-border/60 backdrop-blur-xl">
            <button
              type="button"
              onClick={handleBackToChoose}
              className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
            >
              <ArrowLeft size={15} />
              Voltar para as opções
            </button>
            <div className="mb-2 flex items-center gap-3">
              <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl">
                <Ticket size={20} />
              </div>
              <div>
                <h2 className="text-foreground text-lg font-bold">Entrar com Código de Convite</h2>
                <p className="text-muted-foreground text-xs">
                  Vincule-se à equipe da sua academia
                </p>
              </div>
            </div>
            <p className="text-muted-foreground mb-6 text-xs leading-relaxed border-b border-border/40 pb-4">
              Digite o código de acesso compartilhado pelo administrador da sua academia para ingressar imediatamente com suas permissões.
            </p>

            <form onSubmit={handleInviteSubmit} noValidate className="space-y-4">
              <div className="group">
                <label htmlFor="inviteCode" className="text-foreground mb-1.5 block text-xs font-semibold">
                  Código do convite
                </label>
                <input
                  id="inviteCode"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Ex: ACAD-9876"
                  autoCapitalize="characters"
                  className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border px-3.5 py-2.5 font-mono text-center text-base uppercase tracking-widest outline-none ring-0 transition-all focus:ring-2"
                />
              </div>

              {error && (
                <div className="bg-destructive/10 text-destructive flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="bg-primary text-primary-foreground hover:bg-primary/90 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold shadow-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
              >
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Validando convite...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <CheckCircle2 size={16} />
                    Entrar na equipe
                  </span>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10" style={gradientStyle}>
      <div className="w-full max-w-3xl space-y-6">
        <div className="text-center space-y-2">
          <img src="/logo_green.png" alt="Proinsight" className="mx-auto h-24 w-auto dark:hidden" />
          <img src="/logo_white.png" alt="Proinsight" className="mx-auto h-24 w-auto hidden dark:block" />
          
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles size={13} />
            Boas-vindas ao ProInsight
          </div>

          <h1 className="text-foreground text-2xl md:text-3xl font-bold tracking-tight">
            Como você deseja começar?
          </h1>
          <p className="text-muted-foreground mx-auto max-w-lg text-sm leading-relaxed">
            Olá, <span className="text-foreground font-semibold">{user?.userName}</span>! Escolha como pretende utilizar a plataforma hoje. Você sempre poderá alternar ou adicionar novos espaços no futuro.
          </p>
        </div>

        {tenants.length > 0 && (
          <div className="bg-background/90 border-border/70 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs backdrop-blur-xl shadow-sm">
            <span className="text-muted-foreground">
              Você já está vinculado a <strong className="text-foreground">{tenants.length}</strong>{' '}
              {tenants.length === 1 ? 'espaço ativo' : 'espaços ativos'}.
            </span>
            <Link
              to="/"
              className="text-primary font-semibold hover:underline inline-flex items-center gap-1"
            >
              Voltar para o sistema
              <ChevronRight size={13} />
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Opção 1: Academia */}
          <button
            type="button"
            onClick={() => {
              setError(null)
              setStep('academia')
            }}
            className="group relative flex flex-col justify-between rounded-2xl border border-border/70 bg-card/85 p-5 text-left shadow-sm backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-card hover:shadow-md active:scale-[0.99]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex size-11 items-center justify-center rounded-xl group-hover:scale-105 transition-transform">
                  <Building2 size={22} />
                </div>
                <Badge variant="secondary" className="text-[10px] font-medium bg-muted/80 text-muted-foreground">
                  Para equipes
                </Badge>
              </div>
              <span className="text-foreground block text-base font-bold group-hover:text-primary transition-colors">
                Criar Academia / Estúdio
              </span>
              <span className="text-muted-foreground mt-1.5 block text-xs leading-relaxed">
                Estrutura completa para academias, estúdios ou boxes: gerencie professores, múltiplos avaliadores e alunos centralizados.
              </span>
            </div>
            <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-primary">
              <span>Configurar academia</span>
              <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* Opção 2: Personal */}
          <button
            type="button"
            onClick={() => {
              setError(null)
              setStep('personal')
            }}
            className="group relative flex flex-col justify-between rounded-2xl border border-border/70 bg-card/85 p-5 text-left shadow-sm backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-card hover:shadow-md active:scale-[0.99]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-xl group-hover:scale-105 transition-transform">
                  <UserCheck size={22} />
                </div>
                <Badge variant="secondary" className="text-[10px] font-medium bg-muted/80 text-muted-foreground">
                  Individual
                </Badge>
              </div>
              <span className="text-foreground block text-base font-bold group-hover:text-primary transition-colors">
                Sou Personal Trainer Autônomo
              </span>
              <span className="text-muted-foreground mt-1.5 block text-xs leading-relaxed">
                Atendimento direto aos seus alunos. Aplique testes, acompanhe a evolução física e emita laudos completos com seu CREF.
              </span>
            </div>
            <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-primary">
              <span>Criar espaço de personal</span>
              <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* Opção 3: Convite */}
          <button
            type="button"
            onClick={() => {
              setError(null)
              setStep('invite')
            }}
            className="group relative flex flex-col justify-between rounded-2xl border border-border/70 bg-card/85 p-5 text-left shadow-sm backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-card hover:shadow-md active:scale-[0.99]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="bg-amber-500/10 text-amber-600 dark:text-amber-400 flex size-11 items-center justify-center rounded-xl group-hover:scale-105 transition-transform">
                  <Ticket size={22} />
                </div>
                <Badge variant="secondary" className="text-[10px] font-medium bg-muted/80 text-muted-foreground">
                  Com código
                </Badge>
              </div>
              <span className="text-foreground block text-base font-bold group-hover:text-primary transition-colors">
                Fui Convidado / Entrar em Equipe
              </span>
              <span className="text-muted-foreground mt-1.5 block text-xs leading-relaxed">
                Recebeu um código da sua academia ou gestor? Entre na equipe para começar a avaliar alunos imediatamente.
              </span>
            </div>
            <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-primary">
              <span>Inserir código de convite</span>
              <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* Opção 4: Explorar */}
          <button
            type="button"
            onClick={handleExploreFirst}
            className="group relative flex flex-col justify-between rounded-2xl border border-border/70 bg-card/85 p-5 text-left shadow-sm backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-card hover:shadow-md active:scale-[0.99]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="bg-blue-500/10 text-blue-600 dark:text-blue-400 flex size-11 items-center justify-center rounded-xl group-hover:scale-105 transition-transform">
                  <Compass size={22} />
                </div>
                <Badge variant="secondary" className="text-[10px] font-medium bg-muted/80 text-muted-foreground">
                  Demonstração
                </Badge>
              </div>
              <span className="text-foreground block text-base font-bold group-hover:text-primary transition-colors">
                Explorar Primeiro
              </span>
              <span className="text-muted-foreground mt-1.5 block text-xs leading-relaxed">
                Conheça nossos protocolos científicos de avaliação, calculadoras e tabelas normativas antes de cadastrar seu espaço.
              </span>
            </div>
            <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-primary">
              <span>Acessar demonstração livre</span>
              <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </div>

        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={logout}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs transition-colors"
          >
            <LogOut size={13} />
            Encerrar sessão
          </button>
        </div>
      </div>
    </div>
  )
}
