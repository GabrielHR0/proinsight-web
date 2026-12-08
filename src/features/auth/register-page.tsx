import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useAuth } from '@/stores/auth'
import { registerSchema, type RegisterInput } from '@/types/auth'
import { isAxiosError } from 'axios'
import {
  Mail,
  Lock,
  User,
  AlertCircle,
  ChevronRight,
  Eye,
  EyeOff,
  BadgeCheck,
  CreditCard,
  Sparkles,
} from 'lucide-react'

export function RegisterPage() {
  const navigate = useNavigate()
  const { register: registerUser } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      userName: '',
      email: '',
      password: '',
      confirmPassword: '',
      cref: '',
      cpf: '',
    },
  })

  async function onSubmit(data: RegisterInput) {
    setError(null)
    try {
      await registerUser(data)
      navigate('/onboarding', { replace: true })
    } catch (err) {
      if (isAxiosError(err) && err.response?.data) {
        const body = err.response.data as Record<string, unknown>
        const violations = body.violations as Array<{ field: string; message: string }> | undefined
        if (violations?.length) {
          setError(violations[0].message)
        } else {
          setError(String(body.detail ?? body.message ?? 'Não foi possível concluir o cadastro'))
        }
      } else {
        setError('Erro de conexão. Verifique sua internet e tente novamente.')
      }
    }
  }

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4 py-10"
      style={{
        backgroundColor: 'var(--muted)',
        backgroundImage:
          'radial-gradient(ellipse at 10% 30%, rgba(90,161,127,0.4) 0%, transparent 50%), radial-gradient(ellipse at 90% 70%, rgba(90,161,127,0.3) 0%, transparent 45%), radial-gradient(ellipse at 50% 10%, rgba(90,161,127,0.15) 0%, transparent 40%)',
        backgroundSize: '200% 200%',
        animation: 'bg-drift 20s ease-in-out infinite',
      }}
    >
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2">
          <img src="/logo_green.png" alt="Proinsight" className="mx-auto h-24 w-auto dark:hidden" />
          <img src="/logo_white.png" alt="Proinsight" className="mx-auto h-24 w-auto hidden dark:block" />

          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles size={13} />
            Cadastro Gratuito
          </div>

          <h1 className="text-foreground text-2xl font-bold tracking-tight">
            Crie sua conta no ProInsight
          </h1>
          <p className="text-muted-foreground text-xs leading-relaxed max-w-sm mx-auto">
            Avaliações físicas com rigor científico, gráficos comparativos e emissão de laudos inteligentes.
          </p>
        </div>

        <div className="bg-background/90 rounded-2xl p-6 md:p-8 shadow-xl border border-border/60 backdrop-blur-xl">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div className="group">
              <label htmlFor="userName" className="text-foreground mb-1.5 block text-xs font-semibold">
                Nome
              </label>
              <div className="relative">
                <User
                  size={16}
                  className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                />
                <input
                  id="userName"
                  autoComplete="name"
                  placeholder="Seu nome completo"
                  className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                  {...register('userName')}
                />
              </div>
              {errors.userName && (
                <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
                  <AlertCircle size={12} /> {errors.userName.message}
                </p>
              )}
            </div>

            <div className="group">
              <label htmlFor="email" className="text-foreground mb-1.5 block text-xs font-semibold">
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
                  autoComplete="email"
                  placeholder="voce@exemplo.com"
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="group">
                <label htmlFor="password" className="text-foreground mb-1.5 block text-xs font-semibold">
                  Senha
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                  />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Mínimo 8 caracteres"
                    className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-10 text-sm outline-none ring-0 transition-all focus:ring-2"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="text-muted-foreground hover:text-foreground absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
                    <AlertCircle size={12} /> {errors.password.message}
                  </p>
                )}
              </div>

              <div className="group">
                <label htmlFor="confirmPassword" className="text-foreground mb-1.5 block text-xs font-semibold">
                  Confirmar Senha
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                  />
                  <input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Repita sua senha"
                    className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                    {...register('confirmPassword')}
                  />
                </div>
                {errors.confirmPassword && (
                  <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
                    <AlertCircle size={12} /> {errors.confirmPassword.message}
                  </p>
                )}
              </div>
            </div>

            <div className="border-border/40 border-t pt-4 space-y-3">
              <div>
                <p className="text-foreground text-xs font-semibold">
                  Documentos e dados profissionais
                </p>
                <p className="text-muted-foreground text-[11px] leading-relaxed">
                  O CPF é obrigatório. Se você for profissional de Educação Física, o CREF é opcional e assina automaticamente seus laudos.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="group">
                  <label htmlFor="cref" className="text-foreground mb-1.5 block text-xs font-medium">
                    CREF <span className="text-muted-foreground font-normal">(opcional)</span>
                  </label>
                  <div className="relative">
                    <BadgeCheck
                      size={16}
                      className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                    />
                    <input
                      id="cref"
                      className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                      placeholder="Ex: 012345-G/RN"
                      {...register('cref')}
                    />
                  </div>
                  {errors.cref && (
                    <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
                      <AlertCircle size={12} /> {errors.cref.message}
                    </p>
                  )}
                </div>

                <div className="group">
                  <label htmlFor="cpf" className="text-foreground mb-1.5 block text-xs font-medium">
                    CPF <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <CreditCard
                      size={16}
                      className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                    />
                    <input
                      id="cpf"
                      className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                      placeholder="000.000.000-00"
                      {...register('cpf')}
                    />
                  </div>
                  {errors.cpf && (
                    <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
                      <AlertCircle size={12} /> {errors.cpf.message}
                    </p>
                  )}
                </div>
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
                  Criando sua conta...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <ChevronRight size={16} />
                  Criar Conta
                </span>
              )}
            </button>
          </form>
        </div>

        <p className="text-muted-foreground text-center text-xs">
          Já tem conta?{' '}
          <Link to="/login" className="text-primary font-semibold transition-colors hover:underline">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  )
}
