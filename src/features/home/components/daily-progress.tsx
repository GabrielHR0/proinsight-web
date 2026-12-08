import { useEffect, useState } from 'react'

export function DailyProgress() {
  const completed = 5
  const total = 8
  const pending = total - completed
  const pct = (completed / total) * 100

  const [animated, setAnimated] = useState(false)
  useEffect(() => {
    const raf = requestAnimationFrame(() => setAnimated(true))
    return () => cancelAnimationFrame(raf)
  }, [])

  const circumference = 2 * Math.PI * 22
  const offset = circumference * (1 - pct / 100)

  return (
    <div className="bg-card flex h-full w-full flex-row items-center gap-4 rounded-3xl border border-border/60 p-5 shadow-sm">
      <div className="relative flex size-14 shrink-0 items-center justify-center">
        <svg className="absolute inset-0 -rotate-90" width="56" height="56" viewBox="0 0 56 56">
          <circle cx="28" cy="28" r="22" fill="none" stroke="currentColor" strokeWidth="5" className="text-foreground/10" />
          <circle
            cx="28"
            cy="28"
            r="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeDasharray={circumference}
            strokeDashoffset={animated ? offset : circumference}
            className="text-link dark:text-primary-foreground"
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 800ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>
        <span className="text-foreground text-sm font-black tracking-tight tabular-nums">{completed}/{total}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-foreground text-sm font-bold tracking-tight">Avaliações hoje</span>
          <span className="text-link dark:text-primary-foreground font-mono text-[11px] font-semibold tabular-nums">{pending} pendentes</span>
        </div>
        <div className="flex items-center gap-1" aria-hidden="true">
          {Array.from({ length: total }).map((_, idx) => (
            <span
              key={idx}
              className={`h-2 flex-1 rounded-full transition-colors ${
                idx < completed ? 'bg-link dark:bg-primary-foreground' : 'bg-foreground/12'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  )
}