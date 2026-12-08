interface SegmentoFaixa {
  label: string
  corClass: string
  porcentagemLargura: number
}

interface RangeGaugeProps {
  titulo: string
  subtituloValor: string
  valorAtual: number
  valorMinimo: number
  valorMaximo: number
  segmentos: SegmentoFaixa[]
  labelsExtremos?: string[]
}

export function RangeGauge({
  titulo,
  subtituloValor,
  valorAtual,
  valorMinimo,
  valorMaximo,
  segmentos,
  labelsExtremos,
}: RangeGaugeProps) {
  const percentualPosicao = Math.min(
    Math.max(((valorAtual - valorMinimo) / (valorMaximo - valorMinimo)) * 100, 4),
    96
  )

  return (
    <div className="w-full">
      <div className="flex justify-between items-center text-[7pt] font-bold text-slate-700 mb-1">
        <span className="uppercase tracking-wider">{titulo}</span>
        <span className="text-emerald-700 font-extrabold">{subtituloValor}</span>
      </div>

      <div className="relative w-full mb-1.5 pt-2">
        <div className="flex w-full h-2 rounded-full overflow-hidden border border-slate-300">
          {segmentos.map((seg, i) => (
            <div
              key={i}
              className={`${seg.corClass} h-full`}
              style={{ width: `${seg.porcentagemLargura}%` }}
              title={seg.label}
            />
          ))}
        </div>

        {/* Ponteiro Indicador */}
        <div
          className="absolute top-0 flex flex-col items-center -translate-x-1/2"
          style={{ left: `${percentualPosicao}%` }}
        >
          <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[6px] border-t-slate-900" />
          <span className="text-[6.5pt] font-black text-slate-900 mt-2 bg-white px-1 border border-slate-300 rounded shadow-xs whitespace-nowrap">
            {valorAtual}
          </span>
        </div>
      </div>

      {labelsExtremos && (
        <div className="flex justify-between text-[5.5pt] font-bold text-slate-500 uppercase tracking-tight">
          {labelsExtremos.map((lbl, i) => (
            <span key={i}>{lbl}</span>
          ))}
        </div>
      )}
    </div>
  )
}
