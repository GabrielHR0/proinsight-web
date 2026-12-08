interface SeparatorProps {
  label?: string
}

export function Separator({ label }: SeparatorProps) {
  if (!label) {
    return <div className="border-b border-foreground/5" />
  }

  return (
    <div className="flex items-center gap-3">
      <span className="text-muted-foreground/80 shrink-0 font-mono text-[10px] font-semibold tracking-[0.16em] uppercase">
        {label}
      </span>
      <div className="h-px flex-1 bg-foreground/8" />
    </div>
  )
}