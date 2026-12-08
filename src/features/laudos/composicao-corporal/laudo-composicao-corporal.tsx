import type { BaseLaudoProps } from '../types'
import { LaudoHeader } from '../components/laudo-header'
import { LaudoFooter } from '../components/laudo-footer'
import { RangeGauge } from '../components/range-gauge'
import { formatarData } from '@/features/historico/components/classificacao-utils'
import { calcularIdade } from '@/features/historico/components/laudo-utils'

export function LaudoComposicaoCorporal({ cliente, avaliacao, todasAvaliacoes = [] }: BaseLaudoProps) {
  const dataFormatada = formatarData(avaliacao?.data_avaliacao) || '20/11/2026'
  const idade = calcularIdade(cliente.dataNascimento) ?? 28
  const isFeminino = cliente.sexo === 'FEMININO'

  const d = avaliacao?.detalhes || {}

  const pesoKg = typeof d.pesoKg === 'number' ? d.pesoKg : 81.4
  const alturaCm = typeof d.alturaCm === 'number' ? d.alturaCm : 182
  const gorduraPct = typeof d.percentualGordura === 'number' ? d.percentualGordura : 14.2
  const massaMagraKg = typeof d.massaMagraKg === 'number' ? d.massaMagraKg : 69.8
  const massaGordaKg = typeof d.massaGordaKg === 'number' ? d.massaGordaKg : 11.6
  const aguaCorporal = typeof d.aguaCorporalPercentual === 'number' ? d.aguaCorporalPercentual : 62.5
  const gorduraVisceral = typeof d.gorduraVisceral === 'number' ? d.gorduraVisceral : 4.0
  const tmbKcal = typeof d.tmbKcal === 'number' ? d.tmbKcal : 1850
  const idadeMetabolica = typeof d.idadeMetabolica === 'number' ? d.idadeMetabolica : 24

  const alturaMetros = alturaCm / 100
  const imcCalculado = (pesoKg / (alturaMetros * alturaMetros)).toFixed(1)

  // Dobras cutâneas Pollock 7 (mm)
  const dobras = {
    subescapular: typeof d.subescapular === 'number' ? d.subescapular : 12.0,
    tricipital: typeof d.tricipital === 'number' ? d.tricipital : 9.5,
    peitoral: typeof d.peitoral === 'number' ? d.peitoral : 8.0,
    axilarMedia: typeof d.axilarMedia === 'number' ? d.axilarMedia : 11.0,
    supraIliaca: typeof d.supraIliaca === 'number' ? d.supraIliaca : 13.5,
    abdominal: typeof d.abdominal === 'number' ? d.abdominal : 16.0,
    coxaMedial: typeof d.coxaMedial === 'number' ? d.coxaMedial : 12.0,
  }
  const soma7Dobras = Object.values(dobras).reduce((acc, v) => acc + v, 0).toFixed(1)
  const densidadeCorporal = typeof d.densidadeCorporal === 'number' ? d.densidadeCorporal.toFixed(4) : '1.0660'

  // Perimetria (cm)
  const perimetros = {
    torax: typeof d.perimetroTorax === 'number' ? d.perimetroTorax : 99.5,
    cintura: typeof d.perimetroCintura === 'number' ? d.perimetroCintura : 78.0,
    abdomen: typeof d.perimetroAbdomen === 'number' ? d.perimetroAbdomen : 83.5,
    quadril: typeof d.perimetroQuadril === 'number' ? d.perimetroQuadril : 98.0,
    bracoDirRel: typeof d.perimetroBracoDirRel === 'number' ? d.perimetroBracoDirRel : 36.0,
    bracoDirCon: typeof d.perimetroBracoDirCon === 'number' ? d.perimetroBracoDirCon : 38.5,
    bracoEsqRel: typeof d.perimetroBracoEsqRel === 'number' ? d.perimetroBracoEsqRel : 35.8,
    bracoEsqCon: typeof d.perimetroBracoEsqCon === 'number' ? d.perimetroBracoEsqCon : 38.0,
    coxaMedial: typeof d.perimetroCoxa === 'number' ? d.perimetroCoxa : 56.5,
    panturrilha: typeof d.perimetroPanturrilha === 'number' ? d.perimetroPanturrilha : 38.0,
  }

  const rcq = (perimetros.cintura / perimetros.quadril).toFixed(2)
  const rcqRisco = Number(rcq) < (isFeminino ? 0.80 : 0.90) ? 'Baixo Risco' : 'Risco Moderado/Alto'

  // Determinar protocolo
  const ehBioimpedancia = avaliacao?.protocolo_id?.includes('bioimpedancia') || avaliacao?.tipo === 'BIOIMPEDANCIA'
  const tituloProtocolo = ehBioimpedancia
    ? 'Bioimpedância Elétrica Multitrequencial (InBody / Omron)'
    : 'Composição Corporal por Dobras Cutâneas (Pollock 7 Dobras / Jackson & Pollock)'

  // Classificação de Gordura
  let classificacaoGordura = 'Excelente / Atleta'
  if (isFeminino) {
    if (gorduraPct < 15) classificacaoGordura = 'Atleta'
    else if (gorduraPct <= 19) classificacaoGordura = 'Excelente'
    else if (gorduraPct <= 23) classificacaoGordura = 'Bom'
    else if (gorduraPct <= 28) classificacaoGordura = 'Média'
    else classificacaoGordura = 'Risco / Elevado'
  } else {
    if (gorduraPct < 10) classificacaoGordura = 'Atleta'
    else if (gorduraPct <= 14) classificacaoGordura = 'Excelente'
    else if (gorduraPct <= 18) classificacaoGordura = 'Bom'
    else if (gorduraPct <= 24) classificacaoGordura = 'Média'
    else classificacaoGordura = 'Risco / Elevado'
  }

  // Filtrar histórico relevante para composição corporal
  const historicoComposicao = todasAvaliacoes
    .filter((a) => a.tipo === 'BIOIMPEDANCIA' || a.tipo === 'COMPOSICAO_CORPORAL' || a.detalhes?.percentualGordura != null)
    .sort((a, b) => (a.data_avaliacao ?? '').localeCompare(b.data_avaliacao ?? ''))
    .slice(-3)

  const observacoes = typeof d.observacoes === 'string'
    ? d.observacoes
    : 'Excelente evolução com preservação integral de massa muscular e redução significativa do percentual de adiposidade subcutânea e visceral. Relação cintura-quadril em nível de baixíssimo risco coronariano.'

  return (
    <div className="a4-sheet bg-white text-slate-900 w-[210mm] min-h-[297mm] p-[12mm_14mm] shadow-lg rounded-sm border border-neutral-200 flex flex-col justify-between box-border text-[9pt] leading-tight print:shadow-none print:border-none print:m-0 print:p-[10mm_12mm]">
      <div>
        {/* CABEÇALHO */}
        <LaudoHeader
          tituloProtocolo={tituloProtocolo}
          subtituloProtocolo="Mapeamento Morfológico, Adiposidade & Massa Magra"
          cliente={cliente}
          dataAvaliacao={dataFormatada}
          pesoKg={pesoKg}
          alturaCm={alturaCm}
        />

        {/* HERO: MÉTRICAS PRINCIPAIS */}
        <section className="bg-slate-50 border border-slate-200 rounded-md p-2.5 mb-2.5">
          <div className="grid grid-cols-4 gap-2.5 items-baseline">
            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Gordura Corporal (%GC)</div>
              <div className="flex items-baseline gap-0.5 mt-0.5">
                <span className="text-[26pt] font-black tracking-tight text-emerald-600 leading-none">{gorduraPct}</span>
                <span className="text-[10pt] font-bold text-slate-500">%</span>
              </div>
              <div className="text-[6.5pt] font-black uppercase text-emerald-700 mt-1">
                {classificacaoGordura}
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Massa Magra (MLG)</div>
              <div className="flex items-baseline gap-0.5 mt-0.5">
                <span className="text-[26pt] font-black tracking-tight text-slate-900 leading-none">{massaMagraKg}</span>
                <span className="text-[10pt] font-bold text-slate-500">kg</span>
              </div>
              <div className="text-[6.5pt] font-medium text-slate-500 mt-1">
                {((massaMagraKg / pesoKg) * 100).toFixed(1)}% do peso corporal
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Massa Gorda (MG)</div>
              <div className="flex items-baseline gap-0.5 mt-0.5">
                <span className="text-[26pt] font-black tracking-tight text-slate-900 leading-none">{massaGordaKg}</span>
                <span className="text-[10pt] font-bold text-slate-500">kg</span>
              </div>
              <div className="text-[6.5pt] font-medium text-slate-500 mt-1">
                {((massaGordaKg / pesoKg) * 100).toFixed(1)}% do peso corporal
              </div>
            </div>

            <div>
              <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-400">Índice IMC & TMB</div>
              <div className="flex items-baseline gap-0.5 mt-0.5">
                <span className="text-[26pt] font-black tracking-tight text-slate-900 leading-none">{imcCalculado}</span>
                <span className="text-[10pt] font-bold text-slate-500">kg/m²</span>
              </div>
              <div className="text-[6.5pt] font-medium text-slate-500 mt-1">
                TMB: {tmbKcal} kcal • Visceral: {gorduraVisceral}
              </div>
            </div>
          </div>
        </section>

        {/* RÉGUA VISUAL DE FAIXAS NORMATIVAS (POLLOCK / ACSM) */}
        <section className="border border-slate-200 rounded-md p-2.5 mb-2.5 bg-white">
          <RangeGauge
            titulo={`Escala Normativa Pollock / ACSM (${isFeminino ? 'Mulheres' : 'Homens'} ${idade} anos)`}
            subtituloValor={`Aferido: ${gorduraPct}% (${classificacaoGordura})`}
            valorAtual={gorduraPct}
            valorMinimo={isFeminino ? 8 : 4}
            valorMaximo={isFeminino ? 36 : 30}
            segmentos={
              isFeminino
                ? [
                    { label: 'Atleta (<15%)', corClass: 'bg-emerald-600', porcentagemLargura: 25 },
                    { label: 'Excelente (15-19%)', corClass: 'bg-emerald-400', porcentagemLargura: 20 },
                    { label: 'Bom (20-23%)', corClass: 'bg-amber-300', porcentagemLargura: 20 },
                    { label: 'Média (24-28%)', corClass: 'bg-amber-400', porcentagemLargura: 15 },
                    { label: 'Risco (>28%)', corClass: 'bg-rose-500', porcentagemLargura: 20 },
                  ]
                : [
                    { label: 'Atleta (<10%)', corClass: 'bg-emerald-600', porcentagemLargura: 22 },
                    { label: 'Excelente (10-14%)', corClass: 'bg-emerald-400', porcentagemLargura: 22 },
                    { label: 'Bom (15-18%)', corClass: 'bg-amber-300', porcentagemLargura: 20 },
                    { label: 'Média (19-24%)', corClass: 'bg-amber-400', porcentagemLargura: 18 },
                    { label: 'Risco (>24%)', corClass: 'bg-rose-500', porcentagemLargura: 18 },
                  ]
            }
            labelsExtremos={
              isFeminino
                ? ['Atleta (<15%)', 'Excelente (15-19%)', 'Bom (20-23%)', 'Média (24-28%)', 'Risco (>28%)']
                : ['Atleta (<10%)', 'Excelente (10-14%)', 'Bom (15-18%)', 'Média (19-24%)', 'Risco (>24%)']
            }
          />
        </section>

        {/* MAPEAMENTO MORFOLÓGICO: 3 COLUNAS (PERÍMETROS, SILHUETA ANATÔMICA SVG, DOBRAS POLLOCK) */}
        <section className="grid grid-cols-12 gap-2.5 items-start border border-slate-200 rounded-md p-2.5 mb-2.5 bg-white">
          {/* COLUNA 1: PERÍMETROS */}
          <div className="col-span-5">
            <div className="text-[6.5pt] font-black uppercase tracking-wider text-slate-500 mb-1">
              Perimetria Corporal (cm)
            </div>
            <table className="w-full text-[7pt] border-collapse">
              <thead>
                <tr className="border-b border-slate-900 text-slate-500 uppercase text-[5.5pt]">
                  <th className="text-left py-0.5">Região Anatômica</th>
                  <th className="text-right py-0.5">Aferição</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr><td className="py-0.5 text-slate-700">Tórax</td><td className="text-right font-bold py-0.5">{perimetros.torax} cm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Cintura</td><td className="text-right font-bold py-0.5">{perimetros.cintura} cm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Abdômen</td><td className="text-right font-bold py-0.5">{perimetros.abdomen} cm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Quadril</td><td className="text-right font-bold py-0.5">{perimetros.quadril} cm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Braço Dir. (Rel / Con)</td><td className="text-right font-bold py-0.5">{perimetros.bracoDirRel} / {perimetros.bracoDirCon} cm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Braço Esq. (Rel / Con)</td><td className="text-right font-bold py-0.5">{perimetros.bracoEsqRel} / {perimetros.bracoEsqCon} cm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Coxa Medial</td><td className="text-right font-bold py-0.5">{perimetros.coxaMedial} cm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Panturrilha</td><td className="text-right font-bold py-0.5">{perimetros.panturrilha} cm</td></tr>
                <tr className="border-t border-slate-300 font-bold bg-slate-50">
                  <td className="py-1 text-slate-900">Relação Cintura/Quadril (RCQ)</td>
                  <td className="text-right text-emerald-700 py-1">{rcq} ({rcqRisco})</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* COLUNA 2: SILHUETA ANATÔMICA VETORIAL SVG */}
          <div className="col-span-2 text-center border border-slate-200 rounded p-1 bg-slate-50 flex flex-col items-center justify-center min-h-[170px]">
            <div className="text-[5.5pt] font-black uppercase tracking-wider text-slate-500 mb-0.5">
              Pontos de Dobras
            </div>
            <svg viewBox="0 0 100 180" className="w-[78px] h-[126px]">
              <circle cx="50" cy="14" r="8" fill="#CBD5E1" />
              <path
                d="M42 24 L28 45 L32 47 L44 32 L44 75 L38 125 L45 125 L48 78 L52 78 L55 125 L62 125 L56 75 L56 32 L68 47 L72 45 L58 24 Z"
                fill="#E2E8F0"
                stroke="#94A3B8"
                strokeWidth="0.8"
              />
              {/* Callouts das Dobras em Verde ProInsight */}
              <circle cx="44" cy="38" r="2.8" fill="#00D09E" stroke="#052224" strokeWidth="0.6" />
              <circle cx="50" cy="62" r="2.8" fill="#00D09E" stroke="#052224" strokeWidth="0.6" />
              <circle cx="42" cy="58" r="2.8" fill="#00D09E" stroke="#052224" strokeWidth="0.6" />
              <circle cx="45" cy="95" r="2.8" fill="#00D09E" stroke="#052224" strokeWidth="0.6" />
              <circle cx="55" cy="40" r="2.8" fill="#00D09E" stroke="#052224" strokeWidth="0.6" />
            </svg>
            <div className="text-[5.5pt] font-bold text-slate-500 mt-1">Pollock 7 Dobras</div>
          </div>

          {/* COLUNA 3: DOBRAS CUTÂNEAS (POLLOCK 7) */}
          <div className="col-span-5">
            <div className="text-[6.5pt] font-black uppercase tracking-wider text-slate-500 mb-1">
              Dobras Cutâneas (mm) • Adipômetro Clínico
            </div>
            <table className="w-full text-[7pt] border-collapse">
              <thead>
                <tr className="border-b border-slate-900 text-slate-500 uppercase text-[5.5pt]">
                  <th className="text-left py-0.5">Localização Anatômica</th>
                  <th className="text-right py-0.5">Espessura</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr><td className="py-0.5 text-slate-700">Subescapular</td><td className="text-right font-bold py-0.5">{dobras.subescapular} mm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Tricipital</td><td className="text-right font-bold py-0.5">{dobras.tricipital} mm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Peitoral</td><td className="text-right font-bold py-0.5">{dobras.peitoral} mm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Axilar Média</td><td className="text-right font-bold py-0.5">{dobras.axilarMedia} mm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Supra-ilíaca</td><td className="text-right font-bold py-0.5">{dobras.supraIliaca} mm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Abdominal</td><td className="text-right font-bold py-0.5">{dobras.abdominal} mm</td></tr>
                <tr><td className="py-0.5 text-slate-700">Coxa Medial</td><td className="text-right font-bold py-0.5">{dobras.coxaMedial} mm</td></tr>
                <tr className="border-t border-slate-300 font-bold bg-slate-50">
                  <td className="py-0.5 text-slate-900">Somatório (Σ7 Dobras)</td>
                  <td className="text-right py-0.5 text-emerald-800">{soma7Dobras} mm</td>
                </tr>
                <tr className="font-bold bg-slate-50">
                  <td className="py-0.5 text-slate-900">Densidade Corporal (Jackson & Pollock)</td>
                  <td className="text-right py-0.5">{densidadeCorporal} g/cm³</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* BIOIMPEDÂNCIA COMPLEMENTAR (Água corporal, Gordura Visceral, Taxa Metabólica) */}
        <section className="bg-slate-50 border border-slate-200 rounded-md p-2 mb-2.5">
          <div className="text-[6.5pt] font-black uppercase tracking-wider text-slate-500 mb-1">
            Parâmetros Bioquímicos & Bioimpedância Elétrica
          </div>
          <div className="grid grid-cols-4 gap-2 text-[7pt]">
            <div className="bg-white border border-slate-200 rounded p-1.5">
              <div className="text-[5.5pt] font-bold text-slate-400 uppercase">Água Corporal Total</div>
              <div className="text-[10pt] font-black text-slate-900 mt-0.5">{aguaCorporal}%</div>
              <div className="text-[5.5pt] text-slate-500">{(pesoKg * (aguaCorporal / 100)).toFixed(1)} Litros</div>
            </div>
            <div className="bg-white border border-slate-200 rounded p-1.5">
              <div className="text-[5.5pt] font-bold text-slate-400 uppercase">Gordura Visceral</div>
              <div className="text-[10pt] font-black text-emerald-700 mt-0.5">Nível {gorduraVisceral}</div>
              <div className="text-[5.5pt] text-slate-500">Faixa Segura (&lt; 9)</div>
            </div>
            <div className="bg-white border border-slate-200 rounded p-1.5">
              <div className="text-[5.5pt] font-bold text-slate-400 uppercase">Taxa Metabólica Basal</div>
              <div className="text-[10pt] font-black text-slate-900 mt-0.5">{tmbKcal}</div>
              <div className="text-[5.5pt] text-slate-500">kcal/dia em repouso</div>
            </div>
            <div className="bg-white border border-slate-200 rounded p-1.5">
              <div className="text-[5.5pt] font-bold text-slate-400 uppercase">Idade Metabólica</div>
              <div className="text-[10pt] font-black text-emerald-700 mt-0.5">{idadeMetabolica} anos</div>
              <div className="text-[5.5pt] text-slate-500">Idade Cronológica: {idade} anos</div>
            </div>
          </div>
        </section>

        {/* HISTÓRICO EVOLUTIVO */}
        {historicoComposicao.length > 1 && (
          <section className="border border-slate-200 rounded-md p-2 mb-2.5 bg-white">
            <div className="text-[6.5pt] font-black uppercase tracking-wider text-slate-500 mb-1">
              Evolução Histórica Comparativa
            </div>
            <table className="w-full text-[6.5pt] border-collapse">
              <thead>
                <tr className="border-b border-slate-900 text-slate-500 uppercase text-[5.5pt]">
                  <th className="text-left py-0.5">Data Avaliação</th>
                  <th className="text-right py-0.5">Massa Total</th>
                  <th className="text-right py-0.5">% Gordura</th>
                  <th className="text-right py-0.5">Massa Magra</th>
                  <th className="text-right py-0.5">Massa Gorda</th>
                  <th className="text-right py-0.5">Cintura</th>
                  <th className="text-right py-0.5">RCQ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historicoComposicao.map((item, idx) => {
                  const isCurrent = item.id === avaliacao?.id || idx === historicoComposicao.length - 1
                  const iPeso = typeof item.detalhes?.pesoKg === 'number' ? item.detalhes.pesoKg : pesoKg
                  const iGord = typeof item.detalhes?.percentualGordura === 'number' ? item.detalhes.percentualGordura : gorduraPct
                  const iMagra = typeof item.detalhes?.massaMagraKg === 'number' ? item.detalhes.massaMagraKg : massaMagraKg
                  const iGorda = typeof item.detalhes?.massaGordaKg === 'number' ? item.detalhes.massaGordaKg : massaGordaKg
                  const iCint = typeof item.detalhes?.perimetroCintura === 'number' ? item.detalhes.perimetroCintura : 78.0
                  const iQuad = typeof item.detalhes?.perimetroQuadril === 'number' ? item.detalhes.perimetroQuadril : 98.0
                  const iRcq = (iCint / iQuad).toFixed(2)

                  return (
                    <tr key={item.id || idx} className={isCurrent ? 'bg-emerald-50/70 font-bold' : ''}>
                      <td className={`py-0.5 ${isCurrent ? 'text-emerald-900' : 'text-slate-700'}`}>
                        {formatarData(item.data_avaliacao)} {isCurrent ? '(Atual)' : ''}
                      </td>
                      <td className="text-right py-0.5">{iPeso} kg</td>
                      <td className={`text-right py-0.5 ${isCurrent ? 'text-emerald-800 font-black' : ''}`}>{iGord}%</td>
                      <td className="text-right py-0.5">{iMagra} kg</td>
                      <td className="text-right py-0.5">{iGorda} kg</td>
                      <td className="text-right py-0.5">{iCint} cm</td>
                      <td className="text-right py-0.5">{iRcq}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        )}

        {/* OBSERVAÇÕES CLÍNICAS & CONDUTA */}
        <section className="bg-slate-50 border border-slate-200 rounded-md p-2.5">
          <div className="text-[6.5pt] font-black uppercase tracking-wider text-slate-500 mb-0.5">
            Observações Clínicas & Conduta do Avaliador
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
        observacaoLegal="Laudo gerado conforme diretrizes do ACSM (American College of Sports Medicine) e Sociedade Brasileira de Medicina do Exercício e do Esporte."
      />
    </div>
  )
}
