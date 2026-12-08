import { useMemo } from 'react'
import type { BaseLaudoProps, TipoLaudo } from './types'
import { LaudoVo2Max } from './vo2max/laudo-vo2max'
import { LaudoFuncionalIdoso } from './funcional-idoso/laudo-funcional-idoso'
import { LaudoComposicaoCorporal } from './composicao-corporal/laudo-composicao-corporal'
import { LaudoImc } from './imc/laudo-imc'

export function detectarTipoLaudo(tipo?: string, protocoloId?: string, protocoloNome?: string): TipoLaudo {
  const t = (tipo ?? '').toUpperCase()
  const pId = (protocoloId ?? '').toLowerCase()
  const pNome = (protocoloNome ?? '').toLowerCase()

  if (
    t === 'FUNCIONAL' ||
    pId.includes('idoso') ||
    pId.includes('fullerton') ||
    pId.includes('funcional') ||
    pNome.includes('idoso') ||
    pNome.includes('fullerton')
  ) {
    return 'FUNCIONAL'
  }

  if (
    t === 'VO2_MAX' ||
    pId.includes('vo2') ||
    pId.includes('cooper') ||
    pId.includes('esteira') ||
    pNome.includes('cooper') ||
    pNome.includes('esteira')
  ) {
    return 'VO2_MAX'
  }

  if (t === 'IMC' || pId.includes('imc') || pNome.includes('imc')) {
    return 'IMC'
  }

  if (
    t === 'BIOIMPEDANCIA' ||
    t === 'COMPOSICAO_CORPORAL' ||
    pId.includes('bioimpedancia') ||
    pId.includes('pollock') ||
    pId.includes('dobras') ||
    pNome.includes('bioimpedancia') ||
    pNome.includes('pollock')
  ) {
    return 'COMPOSICAO_CORPORAL'
  }

  return 'COMPOSICAO_CORPORAL'
}

export function LaudoDispatcher({ cliente, avaliacao, todasAvaliacoes = [] }: BaseLaudoProps) {
  // Identifica o modelo exato da avaliação diretamente dos dados do backend
  const tipo = useMemo(() => {
    return detectarTipoLaudo(avaliacao?.tipo, avaliacao?.protocolo_id, avaliacao?.protocolo_nome)
  }, [avaliacao])

  return (
    <div className="w-full flex justify-center">
      {tipo === 'FUNCIONAL' && (
        <LaudoFuncionalIdoso
          cliente={cliente}
          avaliacao={avaliacao}
          todasAvaliacoes={todasAvaliacoes}
        />
      )}

      {tipo === 'VO2_MAX' && (
        <LaudoVo2Max
          cliente={cliente}
          avaliacao={avaliacao}
          todasAvaliacoes={todasAvaliacoes}
        />
      )}

      {tipo === 'COMPOSICAO_CORPORAL' && (
        <LaudoComposicaoCorporal
          cliente={cliente}
          avaliacao={avaliacao}
          todasAvaliacoes={todasAvaliacoes}
        />
      )}

      {tipo === 'IMC' && (
        <LaudoImc
          cliente={cliente}
          avaliacao={avaliacao}
          todasAvaliacoes={todasAvaliacoes}
        />
      )}
    </div>
  )
}
