import { Link } from 'react-router-dom'
import { Building2, Plus, UserCheck, ChevronDown, ArrowUpRight } from 'lucide-react'
import { useAuth } from '@/stores/auth'
import { useMyTenants } from '@/hooks/use-my-tenants'
import { unwrapPage } from '@/lib/pagination'
import { Badge } from '@/components/ui/badge'

interface TenantSwitcherProps {
  onNavigate?: () => void
  className?: string
}

export function TenantSwitcher({ onNavigate, className = '' }: TenantSwitcherProps) {
  const { activeAcademiaId, switchAcademia } = useAuth()
  const { data: rawTenants, isLoading } = useMyTenants()
  const tenants = unwrapPage(rawTenants)

  if (isLoading && tenants.length === 0) {
    return (
      <div className={`px-4 py-3 border-b border-border/70 ${className}`}>
        <div className="bg-muted/60 h-10 w-full animate-pulse rounded-xl" />
      </div>
    )
  }

  if (tenants.length === 0) {
    return (
      <div className={`px-4 py-3 border-b border-border/70 ${className}`}>
        <Link
          to="/onboarding"
          aria-label="Configurar organização"
          onClick={onNavigate}
          className="group bg-grain flex w-full items-center justify-between gap-2.5 rounded-xl border border-border/80 bg-card p-3 text-left transition-colors duration-150 hover:border-foreground/30 active:scale-[0.98]"
        >
          <div className="min-w-0 flex-1 leading-tight">
            <span className="text-foreground block truncate text-xs font-semibold transition-colors group-hover:text-primary">
              Ativar meu espaço
            </span>
            <span className="text-muted-foreground mt-0.5 block truncate text-[10px]">
              Criar academia ou perfil de personal
            </span>
          </div>
          <ArrowUpRight size={15} className="text-muted-foreground shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
        </Link>
      </div>
    )
  }

  const selectedTenant = tenants.find((t) => t.id === activeAcademiaId) ?? tenants[0]
  const selectedValue = selectedTenant?.id ?? ''
  const isPersonal = selectedTenant?.type === 'PERSONAL_AUTONOMO'

  return (
    <div className={`px-4 py-3 border-b border-border/70 space-y-2.5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-[10px] font-semibold uppercase tracking-[0.12em]">
          Espaço Ativo
        </span>
        {selectedTenant && (
          <Badge variant="secondary" className="h-5 gap-1 px-1.5 text-[10px] font-medium bg-muted text-muted-foreground">
            {isPersonal ? <UserCheck size={11} className="text-primary" /> : <Building2 size={11} className="text-primary" />}
            {isPersonal ? 'Personal' : 'Academia'}
          </Badge>
        )}
      </div>

      <div className="relative">
        <select
          data-testid="tenant-switcher"
          aria-label="Selecionar organização"
          value={selectedValue}
          onChange={(e) => {
            const nextId = e.target.value
            if (nextId) {
              switchAcademia(nextId)
            }
          }}
          className="bg-background text-foreground border-border/80 hover:border-primary/50 focus:ring-primary/30 w-full appearance-none rounded-xl border py-2 pl-3 pr-8 text-xs font-semibold outline-none transition-all focus:ring-2 cursor-pointer truncate"
        >
          {tenants.map((tenant) => (
            <option key={tenant.id} value={tenant.id}>
              {tenant.name}
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          className="pointer-events-none text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2"
        />
      </div>

      <div className="flex items-center justify-between pt-0.5">
        <Link
          to="/onboarding"
          aria-label="Nova organização"
          onClick={onNavigate}
          className="text-muted-foreground hover:text-primary inline-flex items-center gap-1.5 text-[11px] font-medium transition-colors"
        >
          <Plus size={12} />
          Adicionar outro espaço
        </Link>
      </div>
    </div>
  )
}
