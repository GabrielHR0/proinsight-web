import { useCallback, useEffect, useState } from 'react'
import {
  CAPTCHA_EVENTS,
  captchaStorage,
  dispatchCaptchaReset,
  type CaptchaRequiredDetail,
} from '@/lib/captcha'

export function useCaptchaChallenge() {
  const [required, setRequired] = useState(false)
  const [detail, setDetail] = useState<CaptchaRequiredDetail>({})

  useEffect(() => {
    function onCaptchaRequired(event: Event) {
      const customEvent = event as CustomEvent<CaptchaRequiredDetail>
      setRequired(true)
      setDetail(customEvent.detail ?? {})
    }

    window.addEventListener(CAPTCHA_EVENTS.required, onCaptchaRequired)
    return () => window.removeEventListener(CAPTCHA_EVENTS.required, onCaptchaRequired)
  }, [])

  const reset = useCallback(() => {
    setRequired(false)
    setDetail({})
    captchaStorage.clear()
    dispatchCaptchaReset()
  }, [])

  return { required, detail, reset }
}
