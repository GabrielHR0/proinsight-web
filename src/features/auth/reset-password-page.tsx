import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { authService } from '@/services/auth-service'
import { useCaptchaChallenge } from '@/hooks/use-captcha'
import { CaptchaField } from '@/components/auth/captcha-field'
import { isAxiosError } from 'axios'
import { ArrowLeft, AlertCircle, CheckCircle, Eye, EyeOff, KeyRound, Lock } from 'lucide-react'

const resetSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Mínimo de 8 caracteres')
      .max(72, 'Máximo de 72 caracteres'),
    confirmPassword: z.string().min(1, 'Confirmação de senha é obrigatória'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Senhas não conferem',
    path: ['confirmPassword'],
  })

type ResetInput = z.infer<typeof resetSchema>

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')?.trim() ?? ''
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const { required: captchaRequired, reset: resetCaptcha } = useCaptchaChallenge()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetInput>({
    resolver: zodResolver(resetSchema),
  })

  async function onSubmit(data: ResetInput) {
    setError(null)
    if (!token) {
      setError('Link de redefinição inválido ou expirado. Solicite um novo.')
      return
    }

    try {
      await authService.resetPassword(token, data.newPassword)
      resetCaptcha()
      setSuccess(true)
    } catch (err) {
      if (isAxiosError(err) && err.response) {
        const body = err.response.data as { detail?: string; message?: string } | undefined
        const msg = body?.detail ?? body?.message
        if (err.response.status === 428) {
          setError(msg ?? 'Resolva o captcha para continuar.')
        } else {
          setError(msg ?? 'Não foi possível redefinir a senha')
        }
      } else {
        setError('Erro de conexão. Tente novamente.')
      }
    }
  }

  const pageStyle = {
    backgroundColor: 'var(--muted)',
    backgroundImage:
      'radial-gradient(ellipse at 10% 30%, rgba(90,161,127,0.5) 0%, transparent 50%), radial-gradient(ellipse at 90% 70%, rgba(90,161,127,0.35) 0%, transparent 45%), radial-gradient(ellipse at 50% 10%, rgba(90,161,127,0.2) 0%, transparent 40%)',
    backgroundSize: '200% 200%',
    animation: 'bg-drift 20s ease-in-out infinite',
  }

  if (success) {
    return (
      <div className="flex min-h-screen flex-col px-4" style={pageStyle}>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center">
          <div className="bg-background/80 w-full rounded-2xl p-6 text-center shadow-sm backdrop-blur-xl">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10">
              <CheckCircle size={24} className="text-primary" />
            </div>
            <h1 className="text-foreground text-xl font-bold">Senha redefinida</h1>
            <p className="text-muted-foreground mt-2 text-sm">
              Sua senha foi alterada e as sessões antigas foram encerradas. Entre com a nova senha.
            </p>
            <Link
              to="/login"
              className="text-primary mt-4 inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
            >
              <ArrowLeft size={14} />
              Ir para o login
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col px-4" style={pageStyle}>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <div className="pt-16 text-center">
          <img src="/logo_green.png" alt="Proinsight" className="mx-auto h-40 w-auto dark:hidden" />
          <img src="/logo_white.png" alt="Proinsight" className="mx-auto h-40 w-auto hidden dark:block" />
          <h1 className="text-foreground mt-2 text-2xl font-bold tracking-tight uppercase">PROINSIGHT</h1>
          <p className="text-muted-foreground mt-1 text-sm">Defina uma nova senha</p>
        </div>

        <div className="flex flex-1 flex-col justify-center pb-8">
          <div className="bg-background/80 w-full rounded-2xl p-6 shadow-sm backdrop-blur-xl">
            {!token && (
              <div className="bg-destructive/10 text-destructive mb-5 flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>
                  Link inválido ou expirado.{' '}
                  <Link to="/esqueci-senha" className="font-semibold underline">
                    Solicitar novo link
                  </Link>
                  .
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <div className="group">
                <label htmlFor="newPassword" className="text-foreground mb-1.5 block text-sm font-medium">
                  Nova senha
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                  />
                  <input
                    id="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-10 text-sm outline-none ring-0 transition-all focus:ring-2"
                    {...register('newPassword')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    className="text-muted-foreground hover:text-foreground absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.newPassword && (
                  <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
                    <AlertCircle size={12} /> {errors.newPassword.message}
                  </p>
                )}
              </div>

              <div className="group">
                <label
                  htmlFor="confirmPassword"
                  className="text-foreground mb-1.5 block text-sm font-medium"
                >
                  Confirmar nova senha
                </label>
                <div className="relative">
                  <KeyRound
                    size={16}
                    className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                  />
                  <input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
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

              <CaptchaField required={captchaRequired} />

              {error && (
                <div className="bg-destructive/10 text-destructive flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm">
                  <AlertCircle size={16} className="shrink-0" />
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || !token}
                className="bg-primary text-primary-foreground hover:bg-primary/90 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold shadow-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Redefinindo...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <KeyRound size={16} />
                    Redefinir senha
                  </span>
                )}
              </button>
            </form>
          </div>

          <p className="text-muted-foreground mt-5 text-center text-sm">
            <Link to="/login" className="text-primary font-medium transition-colors hover:underline">
              Voltar para o login
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
