import { z } from 'zod'
import { isValidCpf } from '@/lib/document-validation'

export const loginSchema = z.object({
  login: z.string().min(1, 'E-mail ou nome de usuário é obrigatório'),
  password: z.string().min(1, 'Senha é obrigatória'),
})

// ── Registro (sem tenant obrigatório; CREF opcional, CPF obrigatório) ──
export const registerSchema = z
  .object({
    userName: z.string().trim().min(2, 'Mínimo de 2 caracteres').max(50, 'Máximo de 50 caracteres'),
    email: z.string().trim().email('E-mail inválido'),
    password: z.string().min(8, 'Mínimo de 8 caracteres').max(100, 'Máximo de 100 caracteres'),
    confirmPassword: z.string().min(1, 'Confirmação de senha é obrigatória'),
    cref: z
      .string()
      .trim()
      .max(60, 'CREF deve ter no máximo 60 caracteres')
      .optional(),
    cpf: z
      .string()
      .trim()
      .superRefine((val, ctx) => {
        if (val.length === 0) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'CPF é obrigatório' })
          return
        }
        if (!isValidCpf(val)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'CPF inválido' })
        }
      }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Senhas não conferem',
    path: ['confirmPassword'],
  })

/** Alias mantido para compatibilidade semântica */
export const registerUserSchema = registerSchema

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterUserInput = z.infer<typeof registerSchema>
export type RegisterInput = RegisterUserInput

export interface LoginResponse {
  token: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  userId: string
  userName: string
  email: string
  academiaPermissoes: Record<string, string[]>
}

export interface MeResponse {
  userId: string
  userName: string
  email: string
  academiaPermissoes: Record<string, string[]>
  academiaIds: string[]
  cref?: string | null
  cpf?: string | null
}

export interface UpdateProfileInput {
  userName?: string
  cref?: string | null
  cpf?: string | null
}

export interface User {
  id: string
  userName: string
  email: string
  academiaPermissoes: Record<string, string[]>
  academiaIds: string[]
  cref?: string | null
  cpf?: string | null
}

export interface AcademiaInfo {
  id: string
  permissoes: string[]
}

export interface JwtPayload {
  jti: string
  iss: string
  sub: string
  userId: string
  userName: string
  academiaIds: string[]
  academiaPermissoes: Record<string, string[]>
  iat: number
  exp: number
}
