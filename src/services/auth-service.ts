import { api } from '@/lib/api'
import type {
  LoginInput,
  LoginResponse,
  MeResponse,
  RegisterInput,
  UpdateProfileInput,
  User,
} from '@/types/auth'

function buildRegisterPayload(data: RegisterInput): Record<string, string> {
  const payload: Record<string, string> = {
    userName: data.userName.trim(),
    email: data.email.trim(),
    password: data.password,
    cpf: data.cpf.trim(),
  }

  const cref = data.cref?.trim()
  if (cref) {
    payload.cref = cref
  }

  return payload
}

function normalizeMeToUser(me: MeResponse): User {
  return {
    id: me.userId,
    userName: me.userName,
    email: me.email,
    academiaPermissoes: me.academiaPermissoes ?? {},
    academiaIds: me.academiaIds ?? [],
    cref: me.cref ?? null,
    cpf: me.cpf ?? null,
  }
}

export const authService = {
  login(data: LoginInput) {
    return api.post<LoginResponse>('/auth/login', data)
  },

  register(data: RegisterInput) {
    return api.post<LoginResponse>('/auth/register', buildRegisterPayload(data))
  },

  refresh(refreshToken: string) {
    return api.post<LoginResponse>('/auth/refresh', { refreshToken })
  },

  logout() {
    return api.post<void>('/auth/logout')
  },

  async getMe() {
    const response = await api.get<MeResponse>('/auth/me')
    if (!response.data) {
      return response as unknown as typeof response & { data: User }
    }
    return {
      ...response,
      data: normalizeMeToUser(response.data),
    }
  },

  async updateProfile(data: UpdateProfileInput) {
    const response = await api.patch<MeResponse>('/auth/me', data)
    if (!response.data) {
      return response as unknown as typeof response & { data: User }
    }
    return {
      ...response,
      data: normalizeMeToUser(response.data),
    }
  },

  changePassword(currentPassword: string, newPassword: string) {
    return api.put<void>('/auth/me/password', { currentPassword, newPassword })
  },

  forgotPassword(email: string) {
    return api.post<void>('/auth/forgot-password', { email })
  },

  resetPassword(token: string, newPassword: string) {
    return api.post<void>('/auth/reset-password', { token, newPassword })
  },
}
