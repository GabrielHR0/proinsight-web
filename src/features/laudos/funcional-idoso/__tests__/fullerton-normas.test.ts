import { describe, it, expect } from 'vitest'
import { obterFaixaEsperadaFullerton } from '../fullerton-normas'

describe('obterFaixaEsperadaFullerton', () => {
  it('retorna traço para idades inválidas ou menores que 60', () => {
    expect(obterFaixaEsperadaFullerton('sentar_levantar', 'MASCULINO', undefined)).toBe('—')
    expect(obterFaixaEsperadaFullerton('sentar_levantar', 'MASCULINO', 45)).toBe('—')
  })

  it('retorna faixas esperadas corretas para homens de 68 anos (Carlos Eduardo Antunes)', () => {
    expect(obterFaixaEsperadaFullerton('sentar_levantar', 'MASCULINO', 68)).toBe('12 – 18 rep')
    expect(obterFaixaEsperadaFullerton('flexao_cotovelo', 'MASCULINO', 68)).toBe('15 – 21 rep')
    expect(obterFaixaEsperadaFullerton('marcha_estacionaria', 'MASCULINO', 68)).toBe('86 – 116 passos')
    expect(obterFaixaEsperadaFullerton('sentar_alcancar', 'MASCULINO', 68)).toBe('-3.0 a +3.0 cm')
    expect(obterFaixaEsperadaFullerton('alcancar_costas', 'MASCULINO', 68)).toBe('-7.5 a -1.0 cm')
    expect(obterFaixaEsperadaFullerton('levantar_caminhar', 'MASCULINO', 68)).toBe('4.3 a 5.9 s')
  })

  it('retorna faixas esperadas corretas para mulheres de 72 anos', () => {
    expect(obterFaixaEsperadaFullerton('sentar_levantar', 'FEMININO', 72)).toBe('10 – 15 rep')
    expect(obterFaixaEsperadaFullerton('flexao_cotovelo', 'FEMININO', 72)).toBe('12 – 17 rep')
    expect(obterFaixaEsperadaFullerton('levantar_caminhar', 'FEMININO', 72)).toBe('4.9 a 7.1 s')
  })

  it('retorna faixas esperadas corretas para mulheres de 85 anos', () => {
    expect(obterFaixaEsperadaFullerton('sentar_levantar', 'FEMININO', 85)).toBe('8 – 13 rep')
    expect(obterFaixaEsperadaFullerton('levantar_caminhar', 'FEMININO', 85)).toBe('6.2 a 9.6 s')
  })
})
