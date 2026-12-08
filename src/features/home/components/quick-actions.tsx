import { useNavigate } from 'react-router-dom'
import { UserPlus, Users, ClipboardPlus, CalendarPlus } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface QuickAction {
  icon: React.ComponentType<{ size?: number; className?: string }>
  label: string
  to: string
  state?: Record<string, unknown>
}

const actions: QuickAction[] = [
  { icon: Users, label: 'Alunos', to: '/clientes' },
  { icon: UserPlus, label: 'Novo Aluno', to: '/clientes', state: { openCadastro: true } },
  { icon: ClipboardPlus, label: 'Nova Avaliação', to: '/avaliacao/nova' },
  { icon: CalendarPlus, label: 'Agendar', to: '/agenda' },
]

export function QuickActions() {
  const navigate = useNavigate()

  return (
    <div className="mt-5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="flex gap-2.5">
        {actions.map(({ icon: Icon, label, to, state }) => (
          <Tooltip key={label}>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-2xl border border-primary-foreground/20 bg-primary-foreground/12 px-4 py-2.5 text-xs font-semibold text-primary-foreground backdrop-blur-xs transition-colors hover:bg-primary-foreground/22 active:scale-[0.98]"
                onClick={() => navigate(to, { state })}
              >
                <Icon size={17} className="shrink-0" />
                <span>{label}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {label}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </div>
  )
}
