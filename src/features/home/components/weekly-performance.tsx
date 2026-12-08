import { useState } from 'react'
import { AnimatedNumber } from '@/components/ui/animated-number'

type Periodo = 'diario' | 'semanal' | 'mensal'

const periodos = [
  { value: 'diario' as const, label: 'Hoje' },
  { value: 'semanal' as const, label: 'Semana' },
  { value: 'mensal' as const, label: 'Mês' },
]

const kpis: Record<Periodo, {
  id: string
  label: string
  valor: number
  meta: number
  anterior: number
  unidade: string
  dados: number[]
}[]> = {
  diario: [
    {
      id: 'alunos',
      label: 'Alunos',
      valor: 12,
      meta: 15,
      anterior: 10,
      unidade: '',
      dados: [10, 11, 12, 10, 11, 12, 12],
    },
    {
      id: 'avaliacoes',
      label: 'Avaliações',
      valor: 3,
      meta: 5,
      anterior: 2,
      unidade: '',
      dados: [2, 1, 3, 0, 1, 2, 3],
    },
    {
      id: 'retencao',
      label: 'Retenção',
      valor: 92,
      meta: 95,
      anterior: 88,
      unidade: '%',
      dados: [88, 89, 90, 90, 91, 91, 92],
    },
  ],
  semanal: [
    {
      id: 'alunos',
      label: 'Alunos',
      valor: 48,
      meta: 60,
      anterior: 42,
      unidade: '',
      dados: [42, 43, 44, 45, 46, 47, 48],
    },
    {
      id: 'avaliacoes',
      label: 'Avaliações',
      valor: 24,
      meta: 30,
      anterior: 18,
      unidade: '',
      dados: [18, 20, 21, 22, 23, 23, 24],
    },
    {
      id: 'retencao',
      label: 'Retenção',
      valor: 88,
      meta: 95,
      anterior: 82,
      unidade: '%',
      dados: [82, 83, 85, 86, 87, 87, 88],
    },
  ],
  mensal: [
    {
      id: 'alunos',
      label: 'Alunos',
      valor: 48,
      meta: 60,
      anterior: 40,
      unidade: '',
      dados: [40, 42, 43, 45, 46, 47, 48],
    },
    {
      id: 'avaliacoes',
      label: 'Avaliações',
      valor: 86,
      meta: 100,
      anterior: 72,
      unidade: '',
      dados: [72, 76, 78, 80, 82, 84, 86],
    },
    {
      id: 'retencao',
      label: 'Retenção',
      valor: 85,
      meta: 95,
      anterior: 78,
      unidade: '%',
      dados: [78, 80, 81, 82, 83, 84, 85],
    },
  ],
}

const labels: Record<Periodo, string[]> = {
  diario: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'],
  semanal: ['1ª', '2ª', '3ª', '4ª', '5ª', '6ª', '7ª'],
  mensal: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul'],
}

export function WeeklyPerformance() {
  const [periodo, setPeriodo] = useState<Periodo>('diario')
  const [active, setActive] = useState('alunos')
  const itens = kpis[periodo]
  const kpi = itens.find((k) => k.id === active) ?? itens[0]
  const variacao = ((kpi.valor - kpi.anterior) / kpi.anterior) * 100
  const max = Math.max(...kpi.dados)

  return (
    <section className="bg-card rounded-3xl border border-border/70 p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-foreground text-base font-bold tracking-tight">Indicadores</h3>
          <p className="text-muted-foreground text-xs">
            Meta do período: <span className="font-mono font-semibold tabular-nums">{kpi.unidade === 'R$' ? `R$ ${kpi.meta}` : `${kpi.meta}${kpi.unidade}`}</span>
          </p>
        </div>

        <div className="bg-muted flex gap-1 rounded-xl p-1">
          {periodos.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => { setPeriodo(p.value); setActive(itens[0]?.id ?? 'alunos') }}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                periodo === p.value
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {itens.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => setActive(k.id)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors active:scale-[0.98] ${
              active === k.id
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border/70 bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground'
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div className="mb-4 flex items-end justify-between">
        <div className="flex items-baseline gap-1.5">
          <span className="text-foreground text-4xl leading-none font-black tracking-tighter tabular-nums">
            {kpi.unidade === 'R$' ? `R$ ` : ''}
            <AnimatedNumber key={`${periodo}-${kpi.id}`} value={kpi.valor} />
            {kpi.unidade !== 'R$' ? kpi.unidade : ''}
          </span>
          <span className="text-muted-foreground font-mono text-xs tabular-nums">
            / {kpi.unidade === 'R$' ? `R$ ${kpi.meta}` : `${kpi.meta}${kpi.unidade}`}
          </span>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${variacao >= 0 ? 'bg-primary/15 text-link dark:text-primary-foreground' : 'bg-destructive/15 text-destructive'}`}>
          {variacao >= 0 ? '+' : ''}{Math.round(variacao)}%
        </span>
      </div>

      <div className="rounded-2xl border border-border/50 bg-background/60 p-4">
        <div className="flex h-32 items-end gap-2.5">
          {kpi.dados.map((valor, i) => {
            const h = max === 0 ? 0 : (valor / max) * 100
            const isActive = i === kpi.dados.length - 1
            return (
              <div key={`${periodo}-${kpi.id}-${i}`} className="flex flex-1 flex-col items-center gap-1.5">
                <span className={`font-mono text-[10px] font-bold tabular-nums ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {kpi.unidade === '%' ? `${valor}` : valor}
                </span>
                <div className="flex w-full items-end" style={{ height: '84px' }}>
                  <div
                    className={`w-full rounded-t-xl transition-[height] duration-300 ease-out ${
                      isActive
                        ? 'bg-primary dark:bg-secondary'
                        : 'bg-primary/25 hover:bg-primary/40 dark:bg-secondary/30'
                    }`}
                    style={{ height: `${Math.max(h, 10)}%` }}
                  />
                </div>
                <span className={`text-[10px] font-semibold ${isActive ? 'text-primary dark:text-secondary' : 'text-muted-foreground'}`}>
                  {labels[periodo][i]}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <p className="text-muted-foreground mt-3 font-mono text-[11px] tabular-nums">
        {kpi.valor - kpi.anterior > 0 ? '+' : ''}{Math.round(kpi.valor - kpi.anterior)}{kpi.unidade} vs {periodo === 'diario' ? 'ontem' : periodo === 'semanal' ? 'semana anterior' : 'mês anterior'}
      </p>
    </section>
  )
}