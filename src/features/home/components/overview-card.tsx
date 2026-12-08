import { AnimatedNumber } from '@/components/ui/animated-number'

export function OverviewCard() {
  return (
    <section className="grid h-full w-full grid-cols-2 gap-3">
      <div className="bg-card flex flex-col justify-between rounded-3xl border border-border/60 p-5 shadow-sm transition-colors hover:border-foreground/25">
        <span className="text-muted-foreground text-[11px] font-bold tracking-[0.14em] uppercase">
          Alunos ativos
        </span>
        <div className="mt-4 flex items-baseline gap-2">
          <AnimatedNumber value={12} className="text-foreground text-5xl leading-none font-black tracking-tighter tabular-nums" />
          <span className="text-link dark:text-primary-foreground font-mono text-[11px] font-semibold tabular-nums">
            +2 sem
          </span>
        </div>
      </div>

      <div className="bg-card flex flex-col justify-between rounded-3xl border border-border/60 p-5 shadow-sm transition-colors hover:border-foreground/25">
        <span className="text-muted-foreground text-[11px] font-bold tracking-[0.14em] uppercase">
          Agenda hoje
        </span>
        <div className="mt-4 flex items-baseline gap-2">
          <AnimatedNumber value={3} className="text-link dark:text-primary-foreground text-5xl leading-none font-black tracking-tighter tabular-nums" />
          <span className="text-muted-foreground font-mono text-[11px] font-medium tabular-nums">
            14:30 prox
          </span>
        </div>
      </div>
    </section>
  )
}