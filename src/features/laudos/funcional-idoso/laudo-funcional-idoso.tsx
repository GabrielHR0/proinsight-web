import { ShieldCheck, AlertTriangle } from 'lucide-react'
import type { BaseLaudoProps } from '../types'
import { LaudoHeader } from '../components/laudo-header'
import { LaudoFooter } from '../components/laudo-footer'
import { formatarData } from '@/features/historico/components/classificacao-utils'
import { calcularIdade } from '@/features/historico/components/laudo-utils'
import { obterFaixaEsperadaFullerton } from './fullerton-normas'

interface TesteItem {
  id: string
  nome: string
  componente: string
  valorFormatado: string
  faixaEsperada: string
  percentil: number | null
  statusTexto: string
  statusTipo: 'ABAIXO' | 'NORMAL' | 'ACIMA' | 'INDETERMINADO'
}

export function LaudoFuncionalIdoso({ cliente, avaliacao }: BaseLaudoProps) {
  const dataFormatada = formatarData(avaliacao?.data_avaliacao)
  const idade = calcularIdade(cliente.dataNascimento)
  const sexo = cliente.sexo

  // Detalhes brutos retornados pelo backend
  const d = (avaliacao?.detalhes ?? {}) as Record<string, unknown>
  const percentisBackend = (d.percentis ?? {}) as Record<string, unknown>
  const classificacoesBackend = (d.classificacoes ?? {}) as Record<string, unknown>

  // Helper para extrair número seguro
  const obterNumero = (val: unknown): number | null => {
    return typeof val === 'number' && !Number.isNaN(val) ? val : null
  }

  // Helper para buscar percentil de teste tolerando variações de chave
  const buscarPercentil = (chaves: string[]): number | null => {
    for (const chave of chaves) {
      const v = percentisBackend[chave]
      if (typeof v === 'number') return v
    }
    return null
  }

  // Helper para buscar classificação do teste
  const buscarClassificacao = (chaves: string[]): string | null => {
    for (const chave of chaves) {
      const v = classificacoesBackend[chave]
      if (typeof v === 'string' && v.trim().length > 0) return v
    }
    return null
  }

  // 1. Sentar e Levantar (30s)
  const vSentarLevantar = obterNumero(d.sentarLevantar30s)
  const pSentarLevantar = buscarPercentil(['sentarLevantar', 'SENTAR_LEVANTAR', 'sentarLevantar30s'])
  const cSentarLevantar = buscarClassificacao(['sentarLevantar', 'SENTAR_LEVANTAR'])

  // 2. Flexão de Cotovelo (30s)
  const vFlexaoCotovelo = obterNumero(d.flexaoCotovelo30s)
  const pFlexaoCotovelo = buscarPercentil(['flexaoCotovelo', 'FLEXAO_COTOVELO', 'flexaoCotovelo30s'])
  const cFlexaoCotovelo = buscarClassificacao(['flexaoCotovelo', 'FLEXAO_COTOVELO'])

  // 3. Marcha Estacionária (2 min)
  const vMarcha = obterNumero(d.marchaEstacionaria2Min)
  const pMarcha = buscarPercentil(['marchaEstacionaria', 'MARCHA_ESTACIONARIA', 'marchaEstacionaria2Min'])
  const cMarcha = buscarClassificacao(['marchaEstacionaria', 'MARCHA_ESTACIONARIA'])

  // 4. Sentar e Alcançar os Pés
  const vSentarAlcancar = obterNumero(d.sentarAlcancarPes)
  const pSentarAlcancar = buscarPercentil(['sentarAlcancarPes', 'SENTAR_ALCANCAR_PES', 'sentarAlcancar'])
  const cSentarAlcancar = buscarClassificacao(['sentarAlcancarPes', 'SENTAR_ALCANCAR_PES'])

  // 5. Alcançar as Costas
  const vAlcancarCostas = obterNumero(d.alcancarCostas)
  const pAlcancarCostas = buscarPercentil(['alcancarCostas', 'ALCANCAR_COSTAS'])
  const cAlcancarCostas = buscarClassificacao(['alcancarCostas', 'ALCANCAR_COSTAS'])

  // 6. Levantar, Caminhar 2,44m e Voltar
  const vLevantarCaminhar = obterNumero(d.levantarCaminhar25m)
  const pLevantarCaminhar = buscarPercentil(['levantarCaminhar', 'LEVANTAR_CAMINHAR_2M5', 'levantarCaminhar25m'])
  const cLevantarCaminhar = buscarClassificacao(['levantarCaminhar', 'LEVANTAR_CAMINHAR_2M5'])

  // Determinação de status para cada teste baseado nos dados reais
  const resolverStatus = (percentil: number | null, classificacao: string | null): {
    texto: string
    tipo: 'ABAIXO' | 'NORMAL' | 'ACIMA' | 'INDETERMINADO'
  } => {
    if (classificacao) {
      const cUpper = classificacao.toUpperCase()
      if (cUpper.includes('SUPERIOR') || cUpper.includes('BOM') || cUpper.includes('ACIMA') || cUpper.includes('EXCELENTE')) {
        return { texto: classificacao, tipo: 'ACIMA' }
      }
      if (cUpper.includes('MEDIO') || cUpper.includes('MÉDIO') || cUpper.includes('ADEQUADO') || cUpper.includes('NORMAL')) {
        return { texto: classificacao, tipo: 'NORMAL' }
      }
      if (cUpper.includes('INFERIOR') || cUpper.includes('ABAIXO') || cUpper.includes('ATENÇÃO') || cUpper.includes('FRACO')) {
        return { texto: classificacao, tipo: 'ABAIXO' }
      }
    }
    if (percentil != null) {
      if (percentil > 75) return { texto: 'Acima da Média', tipo: 'ACIMA' }
      if (percentil >= 25) return { texto: 'Adequado / Médio', tipo: 'NORMAL' }
      return { texto: 'Abaixo da Média', tipo: 'ABAIXO' }
    }
    return { texto: '—', tipo: 'INDETERMINADO' }
  }

  const sSentarLevantar = resolverStatus(pSentarLevantar, cSentarLevantar)
  const sFlexaoCotovelo = resolverStatus(pFlexaoCotovelo, cFlexaoCotovelo)
  const sMarcha = resolverStatus(pMarcha, cMarcha)
  const sSentarAlcancar = resolverStatus(pSentarAlcancar, cSentarAlcancar)
  const sAlcancarCostas = resolverStatus(pAlcancarCostas, cAlcancarCostas)
  const sLevantarCaminhar = resolverStatus(pLevantarCaminhar, cLevantarCaminhar)

  const testes: TesteItem[] = [
    {
      id: 'sentar_levantar',
      nome: 'Sentar e Levantar da Cadeira (30s)',
      componente: 'Força e Resistência de Membros Inferiores',
      valorFormatado: vSentarLevantar != null ? `${vSentarLevantar} rep` : '—',
      faixaEsperada: obterFaixaEsperadaFullerton('sentar_levantar', sexo, idade ?? undefined),
      percentil: pSentarLevantar,
      statusTexto: sSentarLevantar.texto,
      statusTipo: sSentarLevantar.tipo,
    },
    {
      id: 'flexao_cotovelo',
      nome: 'Flexão de Cotovelo com Haltere (30s)',
      componente: 'Força e Resistência de Membros Superiores',
      valorFormatado: vFlexaoCotovelo != null ? `${vFlexaoCotovelo} rep` : '—',
      faixaEsperada: obterFaixaEsperadaFullerton('flexao_cotovelo', sexo, idade ?? undefined),
      percentil: pFlexaoCotovelo,
      statusTexto: sFlexaoCotovelo.texto,
      statusTipo: sFlexaoCotovelo.tipo,
    },
    {
      id: 'marcha_estacionaria',
      nome: 'Marcha Estacionária (2 minutos)',
      componente: 'Resistência Cardiorrespiratória & Capacidade Aeróbica',
      valorFormatado: vMarcha != null ? `${vMarcha} passos` : '—',
      faixaEsperada: obterFaixaEsperadaFullerton('marcha_estacionaria', sexo, idade ?? undefined),
      percentil: pMarcha,
      statusTexto: sMarcha.texto,
      statusTipo: sMarcha.tipo,
    },
    {
      id: 'sentar_alcancar',
      nome: 'Sentar e Alcançar os Pés na Cadeira',
      componente: 'Flexibilidade de Membros Inferiores & Lombar',
      valorFormatado: vSentarAlcancar != null ? `${vSentarAlcancar > 0 ? '+' : ''}${vSentarAlcancar} cm` : '—',
      faixaEsperada: obterFaixaEsperadaFullerton('sentar_alcancar', sexo, idade ?? undefined),
      percentil: pSentarAlcancar,
      statusTexto: sSentarAlcancar.texto,
      statusTipo: sSentarAlcancar.tipo,
    },
    {
      id: 'alcancar_costas',
      nome: 'Alcançar as Costas (Back Scratch)',
      componente: 'Flexibilidade de Cintura Escapular & Ombros',
      valorFormatado: vAlcancarCostas != null ? `${vAlcancarCostas > 0 ? '+' : ''}${vAlcancarCostas} cm` : '—',
      faixaEsperada: obterFaixaEsperadaFullerton('alcancar_costas', sexo, idade ?? undefined),
      percentil: pAlcancarCostas,
      statusTexto: sAlcancarCostas.texto,
      statusTipo: sAlcancarCostas.tipo,
    },
    {
      id: 'levantar_caminhar',
      nome: 'Levantar, Caminhar 2,44m e Voltar (8-Foot Up-and-Go)',
      componente: 'Agilidade Motora, Velocidade e Equilíbrio Dinâmico',
      valorFormatado: vLevantarCaminhar != null ? `${vLevantarCaminhar} s` : '—',
      faixaEsperada: obterFaixaEsperadaFullerton('levantar_caminhar', sexo, idade ?? undefined),
      percentil: pLevantarCaminhar,
      statusTexto: sLevantarCaminhar.texto,
      statusTipo: sLevantarCaminhar.tipo,
    },
  ]

  // Percentil Médio Global (vem do backend no campo valor)
  const percentilMedio = typeof avaliacao?.valor === 'number'
    ? Math.round(avaliacao.valor)
    : null

  const classificacaoGlobal = avaliacao?.classificacao_legivel ?? avaliacao?.classificacao ?? '—'

  // Risco de Quedas baseado no Up & Go (ponto de corte: 8.5s segundo Rose et al. e ACSM)
  let riscoQuedasTexto = 'Não avaliado'
  let riscoQuedasElevado = false
  if (vLevantarCaminhar != null) {
    if (vLevantarCaminhar > 8.5) {
      riscoQuedasTexto = 'Risco Elevado de Quedas (> 8.5s)'
      riscoQuedasElevado = true
    } else {
      riscoQuedasTexto = 'Baixo Risco de Quedas (≤ 8.5s)'
      riscoQuedasElevado = false
    }
  }

  // Observações reais do avaliador vindas do backend
  const observacoes = typeof d.observacoes === 'string' && d.observacoes.trim().length > 0
    ? d.observacoes.trim()
    : 'Nenhuma observação clínica adicional registrada pelo avaliador.'

  const tituloProtocolo = avaliacao?.protocolo_nome || 'Avaliação Funcional do Idoso (Bateria de Fullerton)'

  return (
    <div className="a4-sheet bg-white text-slate-900 w-[210mm] min-h-[297mm] p-[12mm_14mm] shadow-lg rounded-sm border border-neutral-200 flex flex-col justify-between box-border text-[9pt] leading-tight print:shadow-none print:border-none print:m-0 print:p-[10mm_12mm]">
      <div>
        {/* CABEÇALHO */}
        <LaudoHeader
          tituloProtocolo={tituloProtocolo}
          subtituloProtocolo="Senior Fitness Test • Rikli & Jones (Normas Clínicas)"
          cliente={cliente}
          dataAvaliacao={dataFormatada}
        />

        {/* HERO: SCORE DE INDEPENDÊNCIA FUNCIONAL */}
        <section className="bg-slate-50 border border-slate-200 rounded-md p-3 mb-3">
          <div className="grid grid-cols-3 gap-3 items-center border-b border-slate-200 pb-2 mb-2">
            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Percentil Médio Global</div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-[32pt] font-black tracking-tight text-emerald-600 leading-none">
                  {percentilMedio != null ? `${percentilMedio}º` : '—'}
                </span>
                {percentilMedio != null && (
                  <span className="text-[10pt] font-bold text-slate-500">Percentil</span>
                )}
              </div>
              <div className="text-[6.5pt] font-black uppercase text-emerald-700 mt-1">
                Classificação: {classificacaoGlobal}
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Risco de Quedas & Fragilidade</div>
              <div className={`flex items-center gap-1.5 mt-1 ${riscoQuedasElevado ? 'text-rose-700' : 'text-emerald-700'}`}>
                {riscoQuedasElevado ? (
                  <AlertTriangle size={22} className="text-rose-600" />
                ) : (
                  <ShieldCheck size={22} className="text-emerald-600" />
                )}
                <span className="text-[11pt] font-black tracking-tight uppercase">{riscoQuedasTexto}</span>
              </div>
              <div className="text-[6.5pt] font-medium text-slate-500 mt-1">
                {vLevantarCaminhar != null
                  ? `Tempo no Up & Go: ${vLevantarCaminhar}s (Limiar seguro: ≤ 8.5s)`
                  : 'Up & Go não mensurado'}
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Autonomia Dinâmica</div>
              <div className="text-[12pt] font-black text-slate-900 mt-1">
                {percentilMedio != null && percentilMedio >= 50
                  ? 'Totalmente Independente'
                  : percentilMedio != null && percentilMedio >= 25
                  ? 'Independência Funcional Moderada'
                  : percentilMedio != null
                  ? 'Atenção para Limitação Funcional'
                  : 'Em Análise'}
              </div>
              <div className="text-[6.5pt] font-medium text-slate-500 mt-0.5">
                {idade ? `Perfil normativo ajustado para ${idade} anos (${sexo === 'FEMININO' ? 'Mulheres' : 'Homens'})` : 'Perfil normativo'}
              </div>
            </div>
          </div>

          <div className="text-[6.5pt] text-slate-500">
            A Bateria de Fullerton (Senior Fitness Test) afere capacidades motoras fundamentais para preservação da mobilidade diária, autonomia física e prevenção de quedas na terceira idade.
          </div>
        </section>

        {/* TABELA DETALHADA DOS 6 TESTES DA BATERIA */}
        <section className="border border-slate-200 rounded-md p-3 mb-3 bg-white">
          <div className="text-[7pt] font-bold uppercase tracking-wider text-slate-500 mb-2">
            Desempenho por Teste Motor da Bateria de Fullerton
          </div>

          <table className="w-full text-[7.5pt] border-collapse">
            <thead>
              <tr className="border-b border-slate-900 text-slate-500 uppercase text-[6pt]">
                <th className="text-left py-1">Teste Motor</th>
                <th className="text-left py-1">Capacidade Avaliada</th>
                <th className="text-center py-1">Resultado</th>
                <th className="text-center py-1">Faixa Esperada (P25-P75)</th>
                <th className="text-center py-1">Percentil</th>
                <th className="text-right py-1">Classificação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {testes.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="py-1.5 font-bold text-slate-900">{t.nome}</td>
                  <td className="py-1.5 text-slate-500 text-[6.5pt]">{t.componente}</td>
                  <td className="py-1.5 text-center font-black text-slate-900">
                    {t.valorFormatado}
                  </td>
                  <td className="py-1.5 text-center text-slate-600 font-medium">{t.faixaEsperada}</td>
                  <td className="py-1.5 text-center">
                    {t.percentil != null ? (
                      <span className="inline-block bg-slate-100 text-slate-800 text-[6.5pt] font-black px-1.5 py-0.5 rounded">
                        P{t.percentil}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-1.5 text-right font-black text-[6.5pt]">
                    {t.statusTipo === 'ACIMA' && <span className="text-emerald-700 uppercase">{t.statusTexto}</span>}
                    {t.statusTipo === 'NORMAL' && <span className="text-slate-800 uppercase">{t.statusTexto}</span>}
                    {t.statusTipo === 'ABAIXO' && <span className="text-rose-600 uppercase">{t.statusTexto}</span>}
                    {t.statusTipo === 'INDETERMINADO' && <span className="text-slate-400">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* RADAR DE BARRAS: DESEMPENHO POR DOMÍNIO FUNCIONAL */}
        <section className="border border-slate-200 rounded-md p-3 mb-3 bg-slate-50/50">
          <div className="text-[7pt] font-bold uppercase tracking-wider text-slate-500 mb-2">
            Perfil das Capacidades Físicas (Percentis 0 a 100)
          </div>

          <div className="space-y-2">
            {testes.map((t) => (
              <div key={t.id} className="flex items-center gap-3">
                <span className="w-44 text-[6.5pt] font-bold text-slate-700 truncate">{t.nome}</span>
                <div className="flex-1 bg-slate-200 h-2.5 rounded-full overflow-hidden border border-slate-300">
                  <div
                    className="bg-emerald-600 h-full rounded-full transition-all"
                    style={{ width: `${t.percentil != null ? Math.min(Math.max(t.percentil, 3), 100) : 0}%` }}
                  />
                </div>
                <span className="w-10 text-right text-[6.5pt] font-black text-slate-800">
                  {t.percentil != null ? `${t.percentil}%` : '—'}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* PARECER GERIÁTRICO & OBSERVAÇÕES REAIS DO AVALIADOR */}
        <section className="border border-slate-200 rounded-md p-3 mb-2 bg-slate-50/70">
          <div className="text-[7.5pt] font-black uppercase tracking-wider text-slate-800 mb-1">
            Parecer Técnico & Observações do Profissional
          </div>

          <p className="text-[7.2pt] text-slate-700 leading-relaxed italic mb-2">
            "{observacoes}"
          </p>

          <div className="border-t border-slate-200 pt-1.5 grid grid-cols-3 gap-2 text-[6.8pt]">
            <div className="bg-white p-2 rounded border border-slate-200">
              <span className="font-bold text-slate-800 block mb-0.5">Treino de Força Muscular:</span>
              <span className="text-slate-600">Exercícios resistidos multiarticulares para sustentação óssea e preservação da massa magra.</span>
            </div>
            <div className="bg-white p-2 rounded border border-slate-200">
              <span className="font-bold text-slate-800 block mb-0.5">Equilíbrio & Propriocepção:</span>
              <span className="text-slate-600">Exercícios unipedais e dinâmicos para aprimoramento da estabilidade e redução de quedas.</span>
            </div>
            <div className="bg-white p-2 rounded border border-slate-200">
              <span className="font-bold text-slate-800 block mb-0.5">Mobilidade Articular:</span>
              <span className="text-slate-600">Alongamentos diários com foco na amplitude de movimento de membros inferiores e ombros.</span>
            </div>
          </div>
        </section>
      </div>

      {/* RODAPÉ */}
      <LaudoFooter
        paginaAtual={1}
        totalPaginas={1}
        observacaoLegal="Bateria de Fullerton padronizada segundo Rikli & Jones (Senior Fitness Test - Human Kinetics / Manole)."
      />
    </div>
  )
}
