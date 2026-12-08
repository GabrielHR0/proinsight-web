import type { BaseLaudoProps } from '../types'
import { LaudoHeader } from '../components/laudo-header'
import { LaudoFooter } from '../components/laudo-footer'
import { RangeGauge } from '../components/range-gauge'
import { formatarData } from '@/features/historico/components/classificacao-utils'

export function LaudoImc({ cliente, avaliacao, todasAvaliacoes = [] }: BaseLaudoProps) {
  const dataFormatada = formatarData(avaliacao?.data_avaliacao) || '20/11/2026'
  const isFeminino = cliente.sexo === 'FEMININO'

  const d = avaliacao?.detalhes || {}

  const pesoKg = typeof d.pesoKg === 'number' ? d.pesoKg : 81.4
  const alturaCm = typeof d.alturaCm === 'number' ? d.alturaCm : 182
  const alturaMetros = alturaCm / 100

  // Cálculo de IMC
  const imcCalculado = typeof avaliacao?.valor === 'number'
    ? Number(avaliacao.valor.toFixed(2))
    : Number((pesoKg / (alturaMetros * alturaMetros)).toFixed(2))

  // Peso saudável ideal segundo OMS (faixa de IMC 18.5 a 24.9)
  const pesoMinimoIdeal = Number((18.5 * alturaMetros * alturaMetros).toFixed(1))
  const pesoMaximoIdeal = Number((24.9 * alturaMetros * alturaMetros).toFixed(1))

  // Diferença do peso atual em relação à faixa saudável
  let deltaPesoIdeal = 0
  let mensagemDelta = 'Dentro da faixa recomendada'
  if (pesoKg > pesoMaximoIdeal) {
    deltaPesoIdeal = Number((pesoKg - pesoMaximoIdeal).toFixed(1))
    mensagemDelta = `+${deltaPesoIdeal} kg acima do teto eutrófico`
  } else if (pesoKg < pesoMinimoIdeal) {
    deltaPesoIdeal = Number((pesoMinimoIdeal - pesoKg).toFixed(1))
    mensagemDelta = `-${deltaPesoIdeal} kg abaixo do piso eutrófico`
  }

  // Classificação OMS
  let classificacao = 'Eutrófico (Peso Normal)'
  let corClassificacao = 'text-emerald-600'
  if (imcCalculado < 16.0) {
    classificacao = 'Magreza Grau III (Severa)'
    corClassificacao = 'text-rose-600'
  } else if (imcCalculado < 17.0) {
    classificacao = 'Magreza Grau II (Moderada)'
    corClassificacao = 'text-amber-600'
  } else if (imcCalculado < 18.5) {
    classificacao = 'Magreza Grau I (Leve)'
    corClassificacao = 'text-amber-500'
  } else if (imcCalculado <= 24.9) {
    classificacao = 'Eutrófico (Peso Normal)'
    corClassificacao = 'text-emerald-600'
  } else if (imcCalculado <= 29.9) {
    classificacao = 'Sobrepeso (Pré-obesidade)'
    corClassificacao = 'text-amber-600'
  } else if (imcCalculado <= 34.9) {
    classificacao = 'Obesidade Grau I'
    corClassificacao = 'text-rose-500'
  } else if (imcCalculado <= 39.9) {
    classificacao = 'Obesidade Grau II'
    corClassificacao = 'text-rose-600'
  } else {
    classificacao = 'Obesidade Grau III (Mórbida)'
    corClassificacao = 'text-rose-700'
  }

  // Circunferências para risco metabólico
  const perimetroCintura = typeof d.perimetroCintura === 'number' ? d.perimetroCintura : 78.0
  const perimetroQuadril = typeof d.perimetroQuadril === 'number' ? d.perimetroQuadril : 98.0
  const rcq = (perimetroCintura / perimetroQuadril).toFixed(2)
  const rcqRisco = Number(rcq) < (isFeminino ? 0.80 : 0.90) ? 'Baixo Risco' : 'Risco Elevado'

  // Relação Cintura-Estatura (RCE / WHtR)
  const rce = (perimetroCintura / alturaCm).toFixed(2)
  const rceRisco = Number(rce) < 0.50 ? 'Baixo Risco (< 0.50)' : 'Risco Aumentado (≥ 0.50)'

  // Histórico de avaliações de IMC
  const historicoImc = todasAvaliacoes
    .filter((a) => a.tipo === 'IMC' || a.detalhes?.imcCalculado != null)
    .sort((a, b) => (a.data_avaliacao ?? '').localeCompare(b.data_avaliacao ?? ''))
    .slice(-4)

  const observacoes = typeof d.observacoes === 'string'
    ? d.observacoes
    : 'O avaliado apresenta Índice de Massa Corporal (IMC) situado na faixa de eutrofia e normalidade conforme as diretrizes da Organização Mundial da Saúde (OMS). As relações antropométricas de cintura-quadril e cintura-estatura ratificam baixo risco para desenvolvimento de síndrome metabólica e complicações cardiovasculares.'

  return (
    <div className="a4-sheet bg-white text-slate-900 w-[210mm] min-h-[297mm] p-[12mm_14mm] shadow-lg rounded-sm border border-neutral-200 flex flex-col justify-between box-border text-[9pt] leading-tight print:shadow-none print:border-none print:m-0 print:p-[10mm_12mm]">
      <div>
        {/* CABEÇALHO */}
        <LaudoHeader
          tituloProtocolo="Avaliação Antropométrica & Índice de Massa Corporal (OMS / Quetelet)"
          subtituloProtocolo="Diagnóstico Nutricional, Envelope Saudável & Risco Cardiometabólico"
          cliente={cliente}
          dataAvaliacao={dataFormatada}
          pesoKg={pesoKg}
          alturaCm={alturaCm}
        />

        {/* HERO: MÉTRICAS CHAVE */}
        <section className="bg-slate-50 border border-slate-200 rounded-md p-3 mb-3">
          <div className="grid grid-cols-4 gap-3 items-baseline border-b border-slate-200 pb-2 mb-2">
            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Índice IMC (Quetelet)</div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className={`text-[28pt] font-black tracking-tight leading-none ${corClassificacao}`}>
                  {imcCalculado.toFixed(1)}
                </span>
                <span className="text-[9pt] font-bold text-slate-500">kg/m²</span>
              </div>
              <div className="text-[6.5pt] font-black uppercase text-slate-800 mt-1">
                {classificacao}
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Massa Corporal Total</div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-[28pt] font-black tracking-tight text-slate-900 leading-none">
                  {pesoKg.toFixed(1)}
                </span>
                <span className="text-[9pt] font-bold text-slate-500">kg</span>
              </div>
              <div className="text-[6.5pt] font-medium text-slate-500 mt-1">
                Estatura: {alturaCm} cm ({alturaMetros} m)
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Faixa Saudável OMS</div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-[24pt] font-black tracking-tight text-slate-900 leading-none">
                  {pesoMinimoIdeal}-{pesoMaximoIdeal}
                </span>
                <span className="text-[9pt] font-bold text-slate-500">kg</span>
              </div>
              <div className="text-[6.5pt] font-medium text-slate-500 mt-1">
                IMC 18.5 – 24.9 kg/m²
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Status em Relação à Meta</div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-[22pt] font-black tracking-tight text-emerald-700 leading-none">
                  {deltaPesoIdeal === 0 ? 'Adequado' : `${deltaPesoIdeal} kg`}
                </span>
              </div>
              <div className="text-[6.5pt] font-medium text-slate-600 mt-1">
                {mensagemDelta}
              </div>
            </div>
          </div>

          <div className="text-[6pt] text-slate-500">
            * O IMC é o padrão internacional de rastreio populacional recomendado pela Organização Mundial da Saúde (OMS), correlacionado com a estatura ao quadrado.
          </div>
        </section>

        {/* RÉGUA DE IMC DA OMS */}
        <section className="border border-slate-200 rounded-md p-3 mb-3 bg-white">
          <RangeGauge
            titulo="Classificação de Massa Corporal da Organização Mundial da Saúde (OMS)"
            subtituloValor={`IMC Atual: ${imcCalculado.toFixed(1)} kg/m² (${classificacao})`}
            valorAtual={imcCalculado}
            valorMinimo={14}
            valorMaximo={42}
            segmentos={[
              { label: 'Magreza (<18.5)', corClass: 'bg-sky-400', porcentagemLargura: 16 },
              { label: 'Eutrófico (18.5-24.9)', corClass: 'bg-emerald-500', porcentagemLargura: 23 },
              { label: 'Sobrepeso (25.0-29.9)', corClass: 'bg-amber-400', porcentagemLargura: 18 },
              { label: 'Obesidade I (30.0-34.9)', corClass: 'bg-orange-500', porcentagemLargura: 18 },
              { label: 'Obesidade II/III (≥35.0)', corClass: 'bg-rose-600', porcentagemLargura: 25 },
            ]}
            labelsExtremos={[
              'Magreza (<18.5)',
              'Eutrófico (18.5-24.9)',
              'Sobrepeso (25-29.9)',
              'Obesidade I (30-34.9)',
              'Obesidade II/III (≥35)',
            ]}
          />
        </section>

        {/* TABELA NORMATIVA OMS & RISCOS ASSOCIADOS */}
        <section className="grid grid-cols-2 gap-3 mb-3">
          <div className="border border-slate-200 rounded-md p-2.5 bg-white">
            <div className="text-[6.5pt] font-black uppercase tracking-wider text-slate-500 mb-1">
              Tabela Normativa Oficial de IMC (OMS / WHO)
            </div>
            <table className="w-full text-[7pt] border-collapse">
              <thead>
                <tr className="border-b border-slate-900 text-slate-500 uppercase text-[5.5pt]">
                  <th className="text-left py-0.5">Faixa de IMC (kg/m²)</th>
                  <th className="text-left py-0.5">Classificação</th>
                  <th className="text-right py-0.5">Risco de Comorbidades</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className={imcCalculado < 18.5 ? 'bg-sky-50 font-bold' : ''}>
                  <td className="py-0.5 text-slate-700">&lt; 18.5</td>
                  <td className="py-0.5">Baixo Peso / Magreza</td>
                  <td className="text-right py-0.5 text-slate-500">Elevado (desnutrição)</td>
                </tr>
                <tr className={imcCalculado >= 18.5 && imcCalculado <= 24.9 ? 'bg-emerald-50/80 font-bold' : ''}>
                  <td className="py-0.5 text-emerald-900">18.5 – 24.9</td>
                  <td className="py-0.5 text-emerald-900">Eutrófico (Normal)</td>
                  <td className="text-right py-0.5 text-emerald-800">Médio / Baixo</td>
                </tr>
                <tr className={imcCalculado >= 25.0 && imcCalculado <= 29.9 ? 'bg-amber-50 font-bold' : ''}>
                  <td className="py-0.5 text-slate-700">25.0 – 29.9</td>
                  <td className="py-0.5">Sobrepeso (Pré-obesidade)</td>
                  <td className="text-right py-0.5 text-amber-700">Aumentado</td>
                </tr>
                <tr className={imcCalculado >= 30.0 && imcCalculado <= 34.9 ? 'bg-rose-50 font-bold' : ''}>
                  <td className="py-0.5 text-slate-700">30.0 – 34.9</td>
                  <td className="py-0.5">Obesidade Classe I</td>
                  <td className="text-right py-0.5 text-rose-700">Moderado</td>
                </tr>
                <tr className={imcCalculado >= 35.0 && imcCalculado <= 39.9 ? 'bg-rose-50 font-bold' : ''}>
                  <td className="py-0.5 text-slate-700">35.0 – 39.9</td>
                  <td className="py-0.5">Obesidade Classe II</td>
                  <td className="text-right py-0.5 text-rose-800">Grave</td>
                </tr>
                <tr className={imcCalculado >= 40.0 ? 'bg-rose-100 font-bold' : ''}>
                  <td className="py-0.5 text-slate-700">≥ 40.0</td>
                  <td className="py-0.5">Obesidade Classe III</td>
                  <td className="text-right py-0.5 text-rose-900 font-black">Muito Grave</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* FATORES COMPLEMENTARES DE RISCO CARDIOMETABÓLICO */}
          <div className="border border-slate-200 rounded-md p-2.5 bg-white flex flex-col justify-between">
            <div>
              <div className="text-[6.5pt] font-black uppercase tracking-wider text-slate-500 mb-1">
                Indicadores Antropométricos de Risco Coronariano
              </div>
              <div className="space-y-2 mt-1">
                <div className="bg-slate-50 border border-slate-200 rounded p-2">
                  <div className="flex justify-between items-center text-[7pt]">
                    <span className="font-bold text-slate-800">Relação Cintura-Quadril (RCQ):</span>
                    <span className="font-black text-emerald-700">{rcq} ({rcqRisco})</span>
                  </div>
                  <div className="text-[6pt] text-slate-500 mt-0.5">
                    Padrão de corte: {isFeminino ? 'Mulheres < 0.80' : 'Homens < 0.90'}. Medida direta de acúmulo de gordura androide/visceral.
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded p-2">
                  <div className="flex justify-between items-center text-[7pt]">
                    <span className="font-bold text-slate-800">Relação Cintura-Estatura (RCE):</span>
                    <span className="font-black text-emerald-700">{rce} ({rceRisco})</span>
                  </div>
                  <div className="text-[6pt] text-slate-500 mt-0.5">
                    Regra prática: A circunferência da cintura deve medir menos que a metade da estatura (RCE &lt; 0.50).
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded p-2">
                  <div className="flex justify-between items-center text-[7pt]">
                    <span className="font-bold text-slate-800">Circunferência Abdominal Isolada:</span>
                    <span className="font-black text-slate-900">{perimetroCintura} cm</span>
                  </div>
                  <div className="text-[6pt] text-slate-500 mt-0.5">
                    Limiares de risco aumentado da OMS: Homens ≥ 94 cm | Mulheres ≥ 80 cm.
                  </div>
                </div>
              </div>
            </div>

            <div className="text-[6pt] font-medium text-slate-400 mt-1">
              * A combinação do IMC com a circunferência abdominal e RCQ fornece precisão diagnóstica superior na estratificação de risco para hipertensão e diabetes tipo 2.
            </div>
          </div>
        </section>

        {/* HISTÓRICO COMPARATIVO SE HOUVER */}
        {historicoImc.length > 1 && (
          <section className="border border-slate-200 rounded-md p-2 mb-3 bg-white">
            <div className="text-[6.5pt] font-black uppercase tracking-wider text-slate-500 mb-1">
              Evolução Histórica da Massa Corporal e IMC
            </div>
            <table className="w-full text-[6.5pt] border-collapse">
              <thead>
                <tr className="border-b border-slate-900 text-slate-500 uppercase text-[5.5pt]">
                  <th className="text-left py-0.5">Data Avaliação</th>
                  <th className="text-right py-0.5">Estatura</th>
                  <th className="text-right py-0.5">Massa Corporal</th>
                  <th className="text-right py-0.5">IMC</th>
                  <th className="text-right py-0.5">Classificação OMS</th>
                  <th className="text-right py-0.5">Variação Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historicoImc.map((item, idx) => {
                  const isCurrent = item.id === avaliacao?.id || idx === historicoImc.length - 1
                  const iPeso = typeof item.detalhes?.pesoKg === 'number' ? item.detalhes.pesoKg : pesoKg
                  const iAltura = typeof item.detalhes?.alturaCm === 'number' ? item.detalhes.alturaCm : alturaCm
                  const iImc = typeof item.valor === 'number' ? item.valor.toFixed(1) : (iPeso / ((iAltura / 100) ** 2)).toFixed(1)
                  const iClass = item.classificacao_legivel ?? item.classificacao ?? 'Normal'

                  return (
                    <tr key={item.id || idx} className={isCurrent ? 'bg-emerald-50/70 font-bold' : ''}>
                      <td className={`py-0.5 ${isCurrent ? 'text-emerald-900' : 'text-slate-700'}`}>
                        {formatarData(item.data_avaliacao)} {isCurrent ? '(Atual)' : ''}
                      </td>
                      <td className="text-right py-0.5">{iAltura} cm</td>
                      <td className="text-right py-0.5">{iPeso} kg</td>
                      <td className={`text-right py-0.5 ${isCurrent ? 'text-emerald-800 font-black' : ''}`}>{iImc} kg/m²</td>
                      <td className="text-right py-0.5">{iClass}</td>
                      <td className="text-right py-0.5 text-slate-500">
                        {idx === 0 ? '—' : `${(iPeso - pesoKg).toFixed(1)} kg`}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        )}

        {/* OBSERVAÇÕES & RECOMENDAÇÕES */}
        <section className="bg-slate-50 border border-slate-200 rounded-md p-2.5">
          <div className="text-[6.5pt] font-black uppercase tracking-wider text-slate-500 mb-0.5">
            Parecer do Profissional de Educação Física
          </div>
          <p className="text-[7pt] text-slate-700 leading-relaxed italic">
            "{observacoes}"
          </p>
        </section>
      </div>

      {/* RODAPÉ */}
      <LaudoFooter
        paginaAtual={1}
        totalPaginas={1}
        observacaoLegal="Laudo emitido com base nos critérios antropométricos da Organização Mundial da Saúde (OMS / Technical Report Series 854)."
      />
    </div>
  )
}
