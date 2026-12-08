import { TurnstileWidget } from '@/components/auth/turnstile-widget'

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY

interface CaptchaFieldProps {
  required: boolean
}

export function CaptchaField({ required }: CaptchaFieldProps) {
  if (!required) return null

  return (
    <div>
      <span className="text-foreground mb-1.5 block text-sm font-medium">
        Verificação de segurança
      </span>
      {SITE_KEY ? (
        <TurnstileWidget />
      ) : (
        <p role="alert" className="text-destructive text-xs">
          Verificação de segurança indisponível. Tente novamente mais tarde.
        </p>
      )}
    </div>
  )
}
