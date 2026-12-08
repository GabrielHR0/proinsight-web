import { describe, it, expect } from 'vitest'
import { loginSchema, registerSchema, registerUserSchema } from '@/types/auth'

describe('loginSchema', () => {
  it('accepts email and password', () => {
    const result = loginSchema.safeParse({ login: 'user@test.com', password: '123' })
    expect(result.success).toBe(true)
  })

  it('accepts username and password', () => {
    const result = loginSchema.safeParse({ login: 'joao', password: '123' })
    expect(result.success).toBe(true)
  })

  it('rejects empty login', () => {
    const result = loginSchema.safeParse({ login: '', password: '123' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('login')
    }
  })

  it('rejects empty password', () => {
    const result = loginSchema.safeParse({ login: 'user@test.com', password: '' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('password')
    }
  })
})

describe('registerSchema (registro com CPF obrigatório)', () => {
  const validUser = {
    email: 'user@test.com',
    password: '12345678',
    userName: 'João Silva',
    confirmPassword: '12345678',
    cpf: '52998224725',
  }

  it('aliases registerUserSchema to registerSchema', () => {
    expect(registerUserSchema).toBe(registerSchema)
  })

  it('accepts valid user data with required cpf and without cref', () => {
    const result = registerSchema.safeParse(validUser)
    expect(result.success).toBe(true)
  })

  it('accepts empty string cref while cpf is required', () => {
    const result = registerSchema.safeParse({ ...validUser, cref: '' })
    expect(result.success).toBe(true)
  })

  it('rejects missing cpf', () => {
    const result = registerSchema.safeParse({
      email: validUser.email,
      password: validUser.password,
      userName: validUser.userName,
      confirmPassword: validUser.confirmPassword,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('cpf')
    }
  })

  it('rejects empty string cpf', () => {
    const result = registerSchema.safeParse({ ...validUser, cpf: '' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('cpf')
    }
  })

  it('accepts a formatted valid cpf', () => {
    const result = registerSchema.safeParse({ ...validUser, cpf: '529.982.247-25' })
    expect(result.success).toBe(true)
  })

  it('rejects cpf with invalid check digits', () => {
    const result = registerSchema.safeParse({ ...validUser, cpf: '11122233344' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('cpf')
    }
  })

  it('rejects invalid cpf shorter than 11 chars', () => {
    const result = registerSchema.safeParse({ ...validUser, cpf: '123' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('cpf')
    }
  })

  it('rejects cref longer than 60 chars', () => {
    const result = registerSchema.safeParse({ ...validUser, cref: 'A'.repeat(61) })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('cref')
    }
  })

  it('rejects mismatched passwords', () => {
    const result = registerSchema.safeParse({ ...validUser, confirmPassword: 'different' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('confirmPassword')
    }
  })

  it('rejects empty confirmPassword', () => {
    const result = registerSchema.safeParse({ ...validUser, confirmPassword: '' })
    expect(result.success).toBe(false)
  })

  it('rejects password shorter than 8 characters', () => {
    const result = registerSchema.safeParse({ ...validUser, password: '1234567' })
    expect(result.success).toBe(false)
  })

  it('rejects userName shorter than 2 characters', () => {
    const result = registerSchema.safeParse({ ...validUser, userName: 'a' })
    expect(result.success).toBe(false)
  })

  it('rejects invalid email', () => {
    const result = registerSchema.safeParse({ ...validUser, email: 'invalid' })
    expect(result.success).toBe(false)
  })

  it('strips extra tenant fields like academiaNome and tenantType', () => {
    const result = registerSchema.safeParse({
      ...validUser,
      academiaNome: 'Acad',
      tenantType: 'ACADEMIA',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).not.toHaveProperty('academiaNome')
      expect(result.data).not.toHaveProperty('tenantType')
    }
  })
})
