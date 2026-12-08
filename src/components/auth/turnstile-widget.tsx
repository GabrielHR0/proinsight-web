import { useEffect, useRef, useState } from 'react'
import { CAPTCHA_EVENTS, captchaStorage } from '@/lib/captcha'
import { loadTurnstile } from '@/lib/turnstile'

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY

export function TurnstileWidget() {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!SITE_KEY || !containerRef.current) return

    let disposed = false

    loadTurnstile()
      .then((turnstile) => {
        if (disposed || !containerRef.current) return
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          theme: 'auto',
          action: 'proinsight-auth',
          callback: (token) => {
            setError(null)
            captchaStorage.set(token)
          },
          'expired-callback': () => captchaStorage.clear(),
          'timeout-callback': () => captchaStorage.clear(),
          'error-callback': () => {
            setError('Não foi possível concluir a verificação. Tente novamente.')
            captchaStorage.clear()
            return true
          },
        })
      })
      .catch(() => {
        if (!disposed) {
          setError('Não foi possível carregar a verificação de segurança.')
        }
      })

    function handleReset() {
      captchaStorage.clear()
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current)
      }
    }

    window.addEventListener(CAPTCHA_EVENTS.reset, handleReset)

    return () => {
      disposed = true
      window.removeEventListener(CAPTCHA_EVENTS.reset, handleReset)
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current)
      }
      widgetIdRef.current = null
    }
  }, [])

  if (!SITE_KEY) return null

  return (
    <div className="space-y-1.5">
      <div ref={containerRef} className="min-h-[65px]" />
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  )
}
