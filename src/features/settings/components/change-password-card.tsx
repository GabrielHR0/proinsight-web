import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { AlertCircle, Eye, EyeOff, KeyRound, Lock } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { CaptchaField } from '@/components/auth/captcha-field'
import { authService } from '@/services/auth-service'
import { useCaptchaChallenge } from '@/hooks/use-captcha'
import { useAuth } from '@/stores/auth'

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Senha atual é obrigatória'),
    newPassword: z
      .string()
      .min(8, 'A nova senha deve ter no mínimo 8 caracteres')
      .max(72, 'Máximo de 72 caracteres'),
    confirmPassword: z.string().min(1, 'Confirmação de senha é obrigatória'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Senhas não conferem',
    path: ['confirmPassword'],
  })

type ChangePasswordInput = z.infer<typeof changePasswordSchema>

export function ChangePasswordCard() {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const { required: captchaRequired, reset: resetCaptcha } = useCaptchaChallenge()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
  })

  async function onSubmit(data: ChangePasswordInput) {
    setError(null)
    try {
      await authService.changePassword(data.currentPassword, data.newPassword)
      reset()
      resetCaptcha()
      toast.success('Senha alterada. Entre novamente com a nova senha.')
      await logout()
      navigate('/login', { replace: true })
    } catch (err) {
      if (isAxiosError(err) && err.response) {
        const body = err.response.data as { detail?: string; message?: string } | undefined
        const msg = body?.detail ?? body?.message
        if (err.response.status === 428) {
          setError(msg ?? 'Resolva o captcha para continuar.')
        } else {
          setError(msg ?? 'Não foi possível alterar a senha')
        }
      } else {
        setError('Erro de conexão. Tente novamente.')
      }
    }
  }

  return (
    <Card className="p-4">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="group">
          <label htmlFor="currentPassword" className="text-foreground mb-1.5 block text-sm font-medium">
            Senha atual
          </label>
          <div className="relative">
            <Lock
              size={16}
              className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
            />
            <input
              id="currentPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-10 text-sm outline-none ring-0 transition-all focus:ring-2"
              {...register('currentPassword')}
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
          {errors.currentPassword && (
            <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
              <AlertCircle size={12} /> {errors.currentPassword.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="group">
            <label htmlFor="newPassword" className="text-foreground mb-1.5 block text-sm font-medium">
              Nova senha
            </label>
            <div className="relative">
              <KeyRound
                size={16}
                className="text-muted-foreground group-focus-within:text-primary absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
              />
              <input
                id="newPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                className="bg-background text-foreground ring-border focus:ring-primary/30 w-full rounded-xl border border-border py-2.5 pl-10 pr-3 text-sm outline-none ring-0 transition-all focus:ring-2"
                {...register('newPassword')}
              />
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
        </div>

            <CaptchaField required={captchaRequired} />

        {error && (
          <div className="bg-destructive/10 text-destructive flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm">
            <AlertCircle size={16} className="shrink-0" />
            {error}
          </div>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? (
            <span className="flex items-center justify-center gap-2">
              <span className="size-4 animate-spin rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground" />
              Alterando...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <KeyRound size={16} />
              Alterar senha
            </span>
          )}
        </Button>
      </form>
    </Card>
  )
}
