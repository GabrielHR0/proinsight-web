import { describe, it, expect, beforeEach, vi } from 'vitest'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { tokenStorage } from '@/lib/token'
import { AUTH_EVENTS } from '@/lib/auth-events'
import { CAPTCHA_EVENTS, captchaStorage } from '@/lib/captcha'

describe('api interceptors', () => {
  beforeEach(() => {
    localStorage.clear()
    captchaStorage.clear()
  })

  it('adds Authorization header when token exists', async () => {
    tokenStorage.set('test-jwt-token', 'refresh')

    const config = { headers: {} as Record<string, string> }
    const handlers = api.interceptors.request.handlers
    const interceptor = handlers?.[0]

    if (interceptor?.fulfilled) {
      const result = await interceptor.fulfilled(config as never)
      expect(result.headers.Authorization).toBe('Bearer test-jwt-token')
    }
  })

  it('does not add Authorization header when no token', async () => {
    const config = { headers: {} as Record<string, string> }
    const handlers = api.interceptors.request.handlers
    const interceptor = handlers?.[0]

    if (interceptor?.fulfilled) {
      const result = await interceptor.fulfilled(config as never)
      expect(result.headers.Authorization).toBeUndefined()
    }
  })

  it('adds X-Academia-Id header when stored', async () => {
    localStorage.setItem('proinsight_academia_id', 'acad-123')

    const config = { headers: {} as Record<string, string> }
    const handlers = api.interceptors.request.handlers
    const interceptor = handlers?.[0]

    if (interceptor?.fulfilled) {
      const result = await interceptor.fulfilled(config as never)
      expect(result.headers['X-Academia-Id']).toBe('acad-123')
    }
  })

  it('adds X-Captcha-Token header on captcha flows when a token is stored', async () => {
    captchaStorage.set('dev-captcha-ok')

    const config = { url: '/auth/login', headers: {} as Record<string, string> }
    const handlers = api.interceptors.request.handlers
    const interceptor = handlers?.[0]

    if (interceptor?.fulfilled) {
      const result = await interceptor.fulfilled(config as never)
      expect(result.headers['X-Captcha-Token']).toBe('dev-captcha-ok')
    }
  })

  it('adds X-Captcha-Token header on register', async () => {
    captchaStorage.set('dev-captcha-ok')

    const config = { url: '/auth/register', headers: {} as Record<string, string> }
    const handlers = api.interceptors.request.handlers
    const interceptor = handlers?.[0]

    if (interceptor?.fulfilled) {
      const result = await interceptor.fulfilled(config as never)
      expect(result.headers['X-Captcha-Token']).toBe('dev-captcha-ok')
    }
  })

  it('does not add X-Captcha-Token outside captcha flows', async () => {
    captchaStorage.set('dev-captcha-ok')

    const config = { url: '/clientes', headers: {} as Record<string, string> }
    const handlers = api.interceptors.request.handlers
    const interceptor = handlers?.[0]

    if (interceptor?.fulfilled) {
      const result = await interceptor.fulfilled(config as never)
      expect(result.headers['X-Captcha-Token']).toBeUndefined()
    }
  })

  it('clears the captcha token after a response uses it', async () => {
    captchaStorage.set('dev-captcha-ok')

    const response = {
      config: { headers: { 'X-Captcha-Token': 'dev-captcha-ok' } },
    } as never
    const handlers = api.interceptors.response.handlers
    const interceptor = handlers?.[0]

    if (interceptor?.fulfilled) {
      await interceptor.fulfilled(response as never)
      expect(captchaStorage.get()).toBeNull()
    }
  })

  it('dispatches captcha required on 428', async () => {
    const spy = vi.fn()
    window.addEventListener(CAPTCHA_EVENTS.required, spy)

    const config = { url: '/auth/login', headers: {} as Record<string, string> } as never
    const error = {
      isAxiosError: true,
      config,
      response: {
        status: 428,
        data: { captchaRequired: true, captchaHeader: 'X-Captcha-Token', detail: 'Resolva o captcha' },
      },
    } as never

    const handlers = api.interceptors.response.handlers
    const interceptor = handlers?.[0]

    await expect(interceptor?.rejected?.(error)).rejects.toBeDefined()

    expect(spy).toHaveBeenCalledTimes(1)
    window.removeEventListener(CAPTCHA_EVENTS.required, spy)
  })

  it('destroys session when /auth/me fails with 403', async () => {
    tokenStorage.set('jwt', 'refresh')
    localStorage.setItem('proinsight_academia_id', 'acad-123')
    const spy = vi.fn()
    window.addEventListener(AUTH_EVENTS.sessionExpired, spy)

    const config = { url: '/auth/me', headers: {} as Record<string, string>, _retry: false } as never
    const error = {
      isAxiosError: true,
      config,
      response: { status: 403, data: {} },
    } as never

    const handlers = api.interceptors.response.handlers
    const interceptor = handlers?.[0]

    await expect(interceptor?.rejected?.(error)).rejects.toBeDefined()

    expect(tokenStorage.getToken()).toBeNull()
    expect(localStorage.getItem('proinsight_academia_id')).toBeNull()
    expect(spy).toHaveBeenCalledTimes(1)
    window.removeEventListener(AUTH_EVENTS.sessionExpired, spy)
  })

  it('destroys session when /auth/me fails with network error', async () => {
    tokenStorage.set('jwt', 'refresh')
    localStorage.setItem('proinsight_academia_id', 'acad-123')
    const spy = vi.fn()
    window.addEventListener(AUTH_EVENTS.sessionExpired, spy)

    const config = { url: '/auth/me', headers: {} } as never
    const error = { isAxiosError: true, config, response: undefined } as never

    const handlers = api.interceptors.response.handlers
    const interceptor = handlers?.[0]

    await expect(interceptor?.rejected?.(error)).rejects.toBeDefined()

    expect(tokenStorage.getToken()).toBeNull()
    expect(localStorage.getItem('proinsight_academia_id')).toBeNull()
    expect(spy).toHaveBeenCalledTimes(1)
    window.removeEventListener(AUTH_EVENTS.sessionExpired, spy)
  })

  it('does not toast access denied on 403 when no tenant is selected', async () => {
    tokenStorage.set('jwt', 'refresh')
    const toastSpy = vi.spyOn(toast, 'error').mockImplementation(() => 0)

    const config = { url: '/clientes', headers: {} } as never
    const error = { isAxiosError: true, config, response: { status: 403, data: {} } } as never

    const handlers = api.interceptors.response.handlers
    const interceptor = handlers?.[0]

    await expect(interceptor?.rejected?.(error)).rejects.toBeDefined()

    expect(toastSpy).not.toHaveBeenCalled()
    toastSpy.mockRestore()
  })

  it('toasts access denied on 403 when a tenant is selected', async () => {
    tokenStorage.set('jwt', 'refresh')
    localStorage.setItem('proinsight_academia_id', 'acad-123')
    const toastSpy = vi.spyOn(toast, 'error').mockImplementation(() => 0)

    const config = { url: '/clientes', headers: {} } as never
    const error = { isAxiosError: true, config, response: { status: 403, data: {} } } as never

    const handlers = api.interceptors.response.handlers
    const interceptor = handlers?.[0]

    await expect(interceptor?.rejected?.(error)).rejects.toBeDefined()

    expect(toastSpy).toHaveBeenCalledWith('Acesso negado')
    toastSpy.mockRestore()
  })
})
