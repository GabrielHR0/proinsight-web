import { describe, it, expect } from 'vitest'
import { detectarTipoLaudo } from '../laudo-dispatcher'

describe('detectarTipoLaudo', () => {
  it('detecta VO2_MAX pelo tipo', () => {
    expect(detectarTipoLaudo('VO2_MAX')).toBe('VO2_MAX')
    expect(detectarTipoLaudo('vo2_max')).toBe('VO2_MAX')
  })

  it('detecta VO2_MAX pelo protocoloId ou protocoloNome', () => {
    expect(detectarTipoLaudo(undefined, 'protocolo_vo2max_cooper')).toBe('VO2_MAX')
    expect(detectarTipoLaudo(undefined, 'protocolo_teste_incremental_esteira')).toBe('VO2_MAX')
    expect(detectarTipoLaudo('CUSTOM', 'custom_id', 'Teste de Cooper 12 Minutos')).toBe('VO2_MAX')
  })

  it('detecta FUNCIONAL pelo tipo e protocolo', () => {
    expect(detectarTipoLaudo('FUNCIONAL')).toBe('FUNCIONAL')
    expect(detectarTipoLaudo(undefined, 'protocolo_idoso_fullerton')).toBe('FUNCIONAL')
    expect(detectarTipoLaudo('GERIATRICO', 'fullerton_bateria', 'Bateria Fullerton Idoso')).toBe('FUNCIONAL')
  })

  it('detecta IMC pelo tipo e protocolo', () => {
    expect(detectarTipoLaudo('IMC')).toBe('IMC')
    expect(detectarTipoLaudo(undefined, 'protocolo_imc_oms')).toBe('IMC')
    expect(detectarTipoLaudo(undefined, undefined, 'Avaliação de IMC')).toBe('IMC')
  })

  it('detecta COMPOSICAO_CORPORAL para bioimpedância e pollock', () => {
    expect(detectarTipoLaudo('BIOIMPEDANCIA')).toBe('COMPOSICAO_CORPORAL')
    expect(detectarTipoLaudo('COMPOSICAO_CORPORAL')).toBe('COMPOSICAO_CORPORAL')
    expect(detectarTipoLaudo(undefined, 'protocolo_pollock_7dobras')).toBe('COMPOSICAO_CORPORAL')
    expect(detectarTipoLaudo(undefined, 'protocolo_bioimpedancia')).toBe('COMPOSICAO_CORPORAL')
    expect(detectarTipoLaudo(undefined, undefined, 'Pollock 3 Dobras')).toBe('COMPOSICAO_CORPORAL')
  })

  it('usa COMPOSICAO_CORPORAL como fallback seguro para tipos desconhecidos', () => {
    expect(detectarTipoLaudo(undefined, undefined, undefined)).toBe('COMPOSICAO_CORPORAL')
    expect(detectarTipoLaudo('DESCONHECIDO')).toBe('COMPOSICAO_CORPORAL')
  })
})
