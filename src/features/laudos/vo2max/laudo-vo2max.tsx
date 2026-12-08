import { CheckCircle2 } from 'lucide-react'
import type { BaseLaudoProps } from '../types'
import { LaudoHeader } from '../components/laudo-header'
import { LaudoFooter } from '../components/laudo-footer'
import { RangeGauge } from '../components/range-gauge'
import { formatarData } from '@/features/historico/components/classificacao-utils'
import { calcularIdade } from '@/features/historico/components/laudo-utils'

export function LaudoVo2Max({ cliente, avaliacao, todasAvaliacoes = [] }: BaseLaudoProps) {
  // Extrai dados da avaliação
  const dataFormatada = formatarData(avaliacao?.data_avaliacao) || '20/11/2026'
  const idade = calcularIdade(cliente.dataNascimento) ?? 28
  const pesoKg = typeof avaliacao?.detalhes?.pesoKg === 'number' ? avaliacao.detalhes.pesoKg : 81.4
  const alturaCm = typeof avaliacao?.detalhes?.alturaCm === 'number' ? avaliacao.detalhes.alturaCm : 182

  const ehEsteira = avaliacao?.protocolo_id?.includes('esteira') || avaliacao?.protocolo_nome?.toLowerCase().includes('esteira')
  const tituloProtocolo = ehEsteira
    ? 'Teste Incremental de Esteira (ACSM / Rampa)'
    : 'Teste de Campo de Cooper (12 Minutos em Pista)'

  const vo2Valor = typeof avaliacao?.valor === 'number'
    ? Number(avaliacao.valor.toFixed(1))
    : 52.4

  const metsValor = (vo2Valor / 3.5).toFixed(1)
  const classificacao = avaliacao?.classificacao_legivel ?? avaliacao?.classificacao ?? 'Excelente'

  const distanciaMetros = typeof avaliacao?.detalhes?.distanciaMetros === 'number'
    ? avaliacao.detalhes.distanciaMetros
    : 2850

  const fcFinal = typeof avaliacao?.detalhes?.frequenciaCardiacaBpm === 'number'
    ? avaliacao.detalhes.frequenciaCardiacaBpm
    : 174

  const velFinal = typeof avaliacao?.detalhes?.velocidadeKmh === 'number'
    ? avaliacao.detalhes.velocidadeKmh
    : 13.5

  const inclinacao = typeof avaliacao?.detalhes?.inclinacaoPercent === 'number'
    ? avaliacao.detalhes.inclinacaoPercent
    : 1.0

  // Cálculo da FCM (Tanaka: 208 - 0.7 * idade)
  const fcm = Math.round(208 - 0.7 * idade)
  const fcr = 58 // FC de Repouso estimada/aferida
  const fcReserva = fcm - fcr

  const z1Min = Math.round(fcr + fcReserva * 0.50)
  const z1Max = Math.round(fcr + fcReserva * 0.60)
  const z2Min = Math.round(fcr + fcReserva * 0.60)
  const z2Max = Math.round(fcr + fcReserva * 0.70)
  const z3Min = Math.round(fcr + fcReserva * 0.70)
  const z3Max = Math.round(fcr + fcReserva * 0.80)
  const z4Min = Math.round(fcr + fcReserva * 0.80)
  const z4Max = Math.round(fcr + fcReserva * 0.90)
  const z5Min = Math.round(fcr + fcReserva * 0.90)
  const z5Max = fcm

  // Observações
  const observacoes = typeof avaliacao?.detalhes?.observacoes === 'string'
    ? avaliacao.detalhes.observacoes
    : 'Excelente capacidade aeróbica demonstrada no teste. O avaliado sustentou ritmo progressivo com excelente eficiência ventilatória e rápida recuperação pós-esforço. Nível compatível com atleta amador de alto rendimento.'

  return (
    <div className="a4-sheet bg-white text-slate-900 w-[210mm] min-h-[297mm] p-[12mm_14mm] shadow-lg rounded-sm border border-neutral-200 flex flex-col justify-between box-border text-[9pt] leading-tight print:shadow-none print:border-none print:m-0 print:p-[10mm_12mm]">
      <div>
        {/* CABEÇALHO */}
        <LaudoHeader
          tituloProtocolo={tituloProtocolo}
          subtituloProtocolo="Avaliação Cardiorrespiratória & Zonas de Treinamento"
          cliente={cliente}
          dataAvaliacao={dataFormatada}
          pesoKg={pesoKg}
          alturaCm={alturaCm}
        />

        {/* SEÇÃO HERO: VO2 MAX METRICS */}
        <section className="bg-slate-50 border border-slate-200 rounded-md p-3 mb-3">
          <div className="grid grid-cols-4 gap-3 items-baseline border-b border-slate-200 pb-2 mb-2">
            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">VO₂ Máximo Estimado</div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-[28pt] font-black tracking-tight text-emerald-600 leading-none">{vo2Valor}</span>
                <span className="text-[9pt] font-bold text-slate-500">mL/kg/min</span>
              </div>
              <div className="text-[6.5pt] font-black uppercase text-emerald-700 mt-1">
                Classificação: {classificacao}
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Equivalente Metabólico</div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-[28pt] font-black tracking-tight text-slate-900 leading-none">{metsValor}</span>
                <span className="text-[9pt] font-bold text-slate-500">METs</span>
              </div>
              <div className="text-[6.5pt] font-medium text-slate-500 mt-1">
                Demanda energética máxima
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">
                {ehEsteira ? 'Velocidade Final' : 'Distância Percorrida'}
              </div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-[28pt] font-black tracking-tight text-slate-900 leading-none">
                  {ehEsteira ? velFinal : distanciaMetros}
                </span>
                <span className="text-[9pt] font-bold text-slate-500">{ehEsteira ? 'km/h' : 'm'}</span>
              </div>
              <div className="text-[6.5pt] font-medium text-slate-500 mt-1">
                {ehEsteira ? `Inclinação: ${inclinacao}%` : 'Duração: 12 min exatos'}
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Frequência Cardíaca</div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-[28pt] font-black tracking-tight text-rose-600 leading-none">{fcFinal}</span>
                <span className="text-[9pt] font-bold text-slate-500">bpm</span>
              </div>
              <div className="text-[6.5pt] font-medium text-slate-500 mt-1">
                {Math.round((fcFinal / fcm) * 100)}% da FCM Estimada ({fcm} bpm)
              </div>
            </div>
          </div>

          {/* RÉGUA NORMATIVA VO2 MAX */}
          <RangeGauge
            titulo="Escala Normativa de Aptidão Aeróbica (ACSM 11ª Edição / Cooper Institute)"
            subtituloValor={`Resultado: ${vo2Valor} mL/kg/min (${classificacao})`}
            valorAtual={vo2Valor}
            valorMinimo={20}
            valorMaximo={60}
            segmentos={[
              { label: 'Muito Ruim', corClass: 'bg-rose-500', porcentagemLargura: 25 },
              { label: 'Ruim', corClass: 'bg-amber-500', porcentagemLargura: 20 },
              { label: 'Médio', corClass: 'bg-amber-300', porcentagemLargura: 20 },
              { label: 'Bom', corClass: 'bg-emerald-400', porcentagemLargura: 15 },
              { label: 'Excelente', corClass: 'bg-emerald-600', porcentagemLargura: 20 },
            ]}
            labelsExtremos={['< 33 Muito Ruim', '33-36 Ruim', '37-41 Médio', '42-45 Bom', '≥ 46 Excelente']}
          />
        </section>

        {/* ZONAS DE TREINAMENTO CARDÍACO ALVO */}
        <section className="border border-slate-200 rounded-md p-3 mb-3">
          <div className="flex justify-between items-center mb-1.5">
            <span className="text-[7pt] font-bold uppercase tracking-wider text-slate-500">
              Prescrição de Zonas Alvo (FCM Tanaka: {fcm} bpm • FC Repouso: {fcr} bpm • Reserva de Karvonen)
            </span>
            <span className="text-[6.5pt] font-bold text-emerald-700">Fisiologia do Exercício</span>
          </div>

          <table className="w-full text-[7pt] border-collapse">
            <thead>
              <tr className="border-b border-slate-900 text-slate-500 uppercase text-[6pt]">
                <th className="text-left py-0.5">Zona</th>
                <th className="text-left py-0.5">Intensidade</th>
                <th className="text-left py-0.5">Objetivo Fisiológico Primário</th>
                <th className="text-center py-0.5">Substrato Energético</th>
                <th className="text-right py-0.5">Faixa Cardíaca</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-1 font-bold">Zona 1</td>
                <td>50% - 60%</td>
                <td>Recuperação Ativa & Regeneração Tecidual</td>
                <td className="text-center">Lipídios (100%)</td>
                <td className="text-right font-bold">{z1Min} - {z1Max} bpm</td>
              </tr>
              <tr className="bg-emerald-50/70 font-bold">
                <td className="py-1 text-emerald-900">Zona 2 (ALVO)</td>
                <td className="text-emerald-900">60% - 70%</td>
                <td className="text-emerald-900">Capacidade Aeróbica / Biogênese Mitocondrial & Base</td>
                <td className="text-center text-emerald-900">Predomínio Lipídico</td>
                <td className="text-right font-black text-emerald-700">{z2Min} - {z2Max} bpm</td>
              </tr>
              <tr>
                <td className="py-1 font-bold">Zona 3</td>
                <td>70% - 80%</td>
                <td>Resistência Cardiorrespiratória & Sustentação de Ritmo</td>
                <td className="text-center">Misto (Glicose + Gordura)</td>
                <td className="text-right font-bold">{z3Min} - {z3Max} bpm</td>
              </tr>
              <tr>
                <td className="py-1 font-bold">Zona 4</td>
                <td>80% - 90%</td>
                <td>Limiar Anaeróbico / Tolerância a Lactato & Acidose</td>
                <td className="text-center">Glicolítico Predominante</td>
                <td className="text-right font-bold">{z4Min} - {z4Max} bpm</td>
              </tr>
              <tr>
                <td className="py-1 font-bold">Zona 5</td>
                <td>90% - 100%</td>
                <td>Potência Aeróbica Máxima (VO₂max) / Intervalado HIIT</td>
                <td className="text-center">Fosfocreatina & Glicose</td>
                <td className="text-right font-bold">{z5Min} - {z5Max} bpm</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* HISTÓRICO DE VO2MAX */}
        {todasAvaliacoes.length > 1 && (
          <section className="border border-slate-200 rounded-md p-2.5 mb-3 bg-slate-50/50">
            <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Evolução Histórica do VO₂ Máximo
            </div>
            <div className="flex gap-4">
              {todasAvaliacoes
                .filter((a) => a.tipo === 'VO2_MAX' && typeof a.valor === 'number')
                .slice(-4)
                .map((a, i) => (
                  <div key={a.id || i} className="bg-white border border-slate-200 rounded p-1.5 flex-1 text-center">
                    <div className="text-[5.5pt] text-slate-400 font-bold">{formatarData(a.data_avaliacao)}</div>
                    <div className="text-[11pt] font-black text-slate-900 leading-tight">{Number(a.valor?.toFixed(1))}</div>
                    <div className="text-[5.5pt] font-bold uppercase text-emerald-700">{a.classificacao_legivel ?? 'OK'}</div>
                  </div>
                ))}
            </div>
          </section>
        )}

        {/* PARECER TÉCNICO & PRESCRIÇÃO AERÓBICA */}
        <section className="border border-slate-200 rounded-md p-3 mb-2 bg-slate-50/70">
          <div className="text-[7.5pt] font-black uppercase tracking-wider text-slate-800 mb-1 flex items-center gap-1.5">
            <CheckCircle2 size={13} className="text-emerald-600" />
            Parecer Fisiológico & Prescrição do Treinamento
          </div>

          <p className="text-[7.2pt] text-slate-700 leading-relaxed mb-2">
            {observacoes}
          </p>

          <div className="border-t border-slate-200 pt-1.5 grid grid-cols-3 gap-2 text-[6.8pt]">
            <div className="bg-white p-2 rounded border border-slate-200">
              <span className="font-bold text-slate-800 block mb-0.5">Volume Semanal:</span>
              <span>120 a 150 minutos divididos em 3 sessões de corrida contínua.</span>
            </div>
            <div className="bg-white p-2 rounded border border-slate-200">
              <span className="font-bold text-slate-800 block mb-0.5">Intensidade Predominante:</span>
              <span>Zona 2 ({z2Min}-{z2Max} bpm) durante 80% do volume total.</span>
            </div>
            <div className="bg-white p-2 rounded border border-slate-200">
              <span className="font-bold text-slate-800 block mb-0.5">Estímulo Intervalado:</span>
              <span>1 sessão semanal de HIIT (tiros curtos em Z4/Z5 com pausa ativa).</span>
            </div>
          </div>
        </section>
      </div>

      {/* RODAPÉ */}
      <LaudoFooter
        paginaAtual={1}
        totalPaginas={1}
        observacaoLegal="Laudo cardiorrespiratório baseado nos critérios normativos do ACSM (American College of Sports Medicine)."
      />
    </div>
  )
}
