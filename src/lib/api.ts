import axios, { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { authService } from '@/services/auth-service'
import { tokenStorage } from '@/lib/token'
import { captchaStorage, dispatchCaptchaRequired, dispatchCaptchaReset } from '@/lib/captcha'
import { dispatchSessionExpired, dispatchTokenRefreshed } from '@/lib/auth-events'

declare module 'axios' {
  export interface AxiosRequestConfig {
    silentErrors?: boolean
  }
}

const CAPTCHA_FLOW_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/me/password',
]

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
})

function clearUsedCaptcha(config?: { headers?: unknown }) {
  const headers = config?.headers as
    | { get?: (name: string) => unknown; delete?: (name: string) => void; [key: string]: unknown }
    | undefined
  if (!headers) return

  const value = typeof headers.get === 'function' ? headers.get('X-Captcha-Token') : headers['X-Captcha-Token']
  if (!value) return

  captchaStorage.clear()
  dispatchCaptchaReset()
  if (typeof headers.delete === 'function') {
    headers.delete('X-Captcha-Token')
  } else {
    delete headers['X-Captcha-Token']
  }
}

// ── Request interceptor ───────────────────────────────
api.interceptors.request.use((config) => {
  const token = tokenStorage.getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  const academiaId = localStorage.getItem('proinsight_academia_id')
  if (academiaId) {
    config.headers['X-Academia-Id'] = academiaId
  }

  const url = config.url?.split('?')[0] ?? ''
  if (CAPTCHA_FLOW_PATHS.includes(url)) {
    const captchaToken = captchaStorage.get()
    if (captchaToken) {
      config.headers['X-Captcha-Token'] = captchaToken
    }
  }

  return config
})

// ── Violation helpers ──────────────────────────────────
interface Violation {
  field: string
  message: string
}

const fieldMessages: Record<string, string> = {
  cpf: 'CPF inválido',
  email: 'E-mail inválido',
  nome: 'Nome é obrigatório',
  dataNascimento: 'Data de nascimento inválida',
  telefone: 'Telefone inválido',
  senha: 'Senha deve ter no mínimo 8 caracteres',
}

function translateViolation(violation: Violation): string {
  return fieldMessages[violation.field] || violation.message
}

// ── Response interceptor ──────────────────────────────
api.interceptors.response.use(
  (response) => {
    clearUsedCaptcha(response.config)
    return response
  },
  async (error) => {
    if (!isAxiosError(error)) return Promise.reject(error)

    clearUsedCaptcha(error.config)

    const originalRequest = error.config as (typeof error.config & { _retry?: boolean }) | undefined
    const status = error.response?.status

    // 401 → refresh automático (uma única tentativa)
    if (status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true
      const refreshToken = tokenStorage.getRefreshToken()
      if (refreshToken) {
        try {
          const { data } = await authService.refresh(refreshToken)
          tokenStorage.set(data.token, data.refreshToken)
          dispatchTokenRefreshed(data.token)
          originalRequest.headers.Authorization = `Bearer ${data.token}`
          return api(originalRequest)
        } catch {
          tokenStorage.clear()
          dispatchSessionExpired()
          return Promise.reject(error)
        }
      } else {
        tokenStorage.clear()
        dispatchSessionExpired()
        return Promise.reject(error)
      }
    }

    // /auth/me falhou por qualquer motivo (403, rede, 500...) → sessão inválida: limpa dados e desloga
    if (originalRequest?.url?.split('?')[0] === '/auth/me') {
      tokenStorage.clear()
      localStorage.removeItem('proinsight_academia_id')
      dispatchSessionExpired()
      return Promise.reject(error)
    }

    // silentErrors → o chamador trata o erro propriamente (sem toasts)
    if ((error.config as { silentErrors?: boolean } | undefined)?.silentErrors) {
      return Promise.reject(error)
    }

    // Sem resposta (backend indisponível / erro de rede) → silencioso, sem toast
    if (!error.response) return Promise.reject(error)

    // 428 — Captcha obrigatório (apenas fluxos iniciados pelo usuário)
    if (status === 428) {
      const url = originalRequest?.url?.split('?')[0] ?? ''

      if (CAPTCHA_FLOW_PATHS.includes(url)) {
        const data = error.response?.data as Record<string, unknown> | undefined
        dispatchCaptchaReset()
        dispatchCaptchaRequired({
          headerName: typeof data?.captchaHeader === 'string' ? data.captchaHeader : undefined,
          message:
            typeof data?.detail === 'string'
              ? data.detail
              : typeof data?.message === 'string'
                ? data.message
                : undefined,
        })
      }
      return Promise.reject(error)
    }

    // 429 — Lockout / Rate limit
    if (status === 429) {
      const data = error.response?.data as Record<string, unknown> | undefined
      toast.error(String(data?.message ?? 'Muitas requisições'))
      return Promise.reject(error)
    }

    // 403 — Acesso negado
    if (status === 403) {
      // Sem tenant selecionado nao ha negacao de permissao para avisar:
      // a sessao simplesmente nao tem academia (ou ela foi removida).
      // Mostrar toast aqui spammaria "Acesso negado" em toda abertura do app.
      if (localStorage.getItem('proinsight_academia_id')) {
        toast.error('Acesso negado')
      }
      return Promise.reject(error)
    }

    // Violations (RFC 7807)
    const data = error.response?.data as Record<string, unknown> | undefined
    const violations = data?.violations as Violation[] | undefined
    if (violations && violations.length > 0) {
      violations.forEach((v) => toast.error(translateViolation(v)))
      return Promise.reject(error)
    }

    // Fallback error messages
    const detail = data?.detail ? String(data.detail) : null
    const message = data?.message ? String(data.message) : null
    if (detail || message) {
      toast.error(detail || message || 'Erro')
    }

    return Promise.reject(error)
  },
)

export { api }
