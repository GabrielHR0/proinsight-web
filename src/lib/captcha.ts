export const CAPTCHA_EVENTS = {
  required: 'proinsight:auth:captcha-required',
  reset: 'proinsight:auth:captcha-reset',
} as const

const CAPTCHA_TOKEN_KEY = 'proinsight_captcha_token'

export interface CaptchaRequiredDetail {
  headerName?: string
  message?: string
}

export const captchaStorage = {
  get(): string | null {
    if (typeof window === 'undefined') return null
    return sessionStorage.getItem(CAPTCHA_TOKEN_KEY)
  },

  set(token: string): void {
    if (typeof window === 'undefined') return
    const trimmed = token.trim()
    if (trimmed) {
      sessionStorage.setItem(CAPTCHA_TOKEN_KEY, trimmed)
    } else {
      sessionStorage.removeItem(CAPTCHA_TOKEN_KEY)
    }
  },

  clear(): void {
    if (typeof window === 'undefined') return
    sessionStorage.removeItem(CAPTCHA_TOKEN_KEY)
  },
}

export function dispatchCaptchaRequired(detail: CaptchaRequiredDetail = {}): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<CaptchaRequiredDetail>(CAPTCHA_EVENTS.required, { detail }))
}

export function dispatchCaptchaReset(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(CAPTCHA_EVENTS.reset))
}
