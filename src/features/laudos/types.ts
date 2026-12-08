import type { Cliente } from '@/types/cliente'
import type { AvaliacaoHistorico } from '@/types/avaliacao'

export type TipoLaudo = 'VO2_MAX' | 'FUNCIONAL' | 'COMPOSICAO_CORPORAL' | 'IMC'

export interface BaseLaudoProps {
  cliente: Cliente
  avaliacao?: AvaliacaoHistorico
  todasAvaliacoes?: AvaliacaoHistorico[]
}
