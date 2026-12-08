import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

const fila = [
  { nome: 'Pedro Almeida', horario: '14:30', protocolo: 'Avaliação Cooper de 12min' },
  { nome: 'Mariana Santos', horario: '15:00', protocolo: 'Avaliação Isocinética' },
  { nome: 'Carlos Lima', horario: '15:45', protocolo: 'Bioimpedância' },
]

export function NextAssessmentCard() {
  const navigate = useNavigate()
  const [index, setIndex] = useState(0)
  const current = fila[index]

  const proximo = () => {
    if (index < fila.length - 1) setIndex(index + 1)
  }

  const anterior = () => {
    if (index > 0) setIndex(index - 1)
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-foreground text-lg font-bold">Próxima avaliação</h2>

      <div className="px-6">
        {index > 0 && index < fila.length - 1 ? (
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={anterior}
              className="text-muted-foreground text-xs font-semibold hover:underline"
            >
              &larr; {fila[index - 1].nome}
            </button>
            <div className="flex items-center gap-1.5">
              {fila.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIndex(i)}
                  className={`h-2 rounded-full transition-all ${
                    i === index ? 'w-6 bg-primary' : 'w-2 bg-muted-foreground/30'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={proximo}
              className="text-link dark:text-primary-foreground text-xs font-semibold hover:underline"
            >
              {fila[index + 1].nome} &rarr;
            </button>
          </div>
        ) : index > 0 ? (
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={anterior}
              className="text-muted-foreground text-xs font-semibold hover:underline"
            >
              &larr; {fila[index - 1].nome}
            </button>
            <div className="flex items-center gap-1.5">
              {fila.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIndex(i)}
                  className={`h-2 rounded-full transition-all ${
                    i === index ? 'w-6 bg-primary' : 'w-2 bg-muted-foreground/30'
                  }`}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {fila.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIndex(i)}
                  className={`h-2 rounded-full transition-all ${
                    i === index ? 'w-6 bg-primary' : 'w-2 bg-muted-foreground/30'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={proximo}
              className="text-link dark:text-primary-foreground text-xs font-semibold hover:underline"
            >
              {fila[index + 1].nome} &rarr;
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => navigate('/avaliacao/nova')}
        className="group flex w-full items-center justify-between rounded-3xl border border-primary bg-primary px-6 py-5 text-left text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 active:scale-[0.98]"
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-primary-foreground/15 px-2.5 py-0.5 font-mono text-[11px] font-bold tracking-wider tabular-nums">
              {current.horario}
            </span>
            <span className="text-primary-foreground/80 text-xs font-medium">
              {current.protocolo}
            </span>
          </div>
          <p className="text-xl font-black tracking-tight">
            {current.nome}
          </p>
        </div>

        <div className="bg-primary-foreground text-primary flex size-10 shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
          <ArrowUpRight size={20} />
        </div>
      </button>
    </div>
  )
}