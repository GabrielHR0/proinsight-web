import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { usePermissions } from '@/hooks/use-permissions'
import { TenantSwitcher } from './tenant-switcher'
import { cn } from '@/lib/utils'
import {
  Home,
  BarChart3,
  Clock,
  CircleUser,
  Users,
  CalendarDays,
  Settings,
  ShieldAlert,
  Building2,
} from 'lucide-react'

const navItems = [
  { to: '/', icon: Home, label: 'Início' },
  { to: '/clientes', icon: Users, label: 'Alunos' },
  { to: '/avaliacoes', icon: BarChart3, label: 'Protocolos' },
  { to: '/agenda', icon: CalendarDays, label: 'Agenda' },
  { to: '/historico', icon: Clock, label: 'Histórico' },
]

export function Sidebar() {
  const location = useLocation()
  const { activeAcademiaId } = useAuth()
  const { hasPermission } = usePermissions()
  const isSuperAdmin = hasPermission('SUPER_ADMIN')
  const canViewAcademia = hasPermission('ACADEMIAS_LER') && !!activeAcademiaId

  const systemItems = [
    ...(canViewAcademia
      ? [{ to: '/minha-academia', icon: Building2, label: 'Minha Academia' }]
      : []),
    { to: '/configuracoes', icon: Settings, label: 'Configurações' },
    { to: '/perfil', icon: CircleUser, label: 'Perfil' },
  ]

  const sections = [
    { label: 'Navegação', items: navItems },
    { label: 'Sistema', items: systemItems },
  ]

  function isActive(to: string) {
    if (to === '/') return location.pathname === '/'
    return location.pathname.startsWith(to)
  }

  return (
    <aside aria-label="Menu lateral" className="bg-sidebar text-sidebar-foreground hidden h-dvh w-64 shrink-0 flex-col border-r border-border/80 md:flex">
      <div className="relative flex h-16 items-center gap-3 overflow-hidden border-b border-border/70 px-5">
        <div
          aria-hidden="true"
          className="bg-dieter-dots mask-corner-tr text-primary/20 pointer-events-none absolute inset-0"
        />
        <div className="bg-primary text-primary-foreground relative flex size-8 shrink-0 items-center justify-center rounded-xl shadow-sm">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 15.5C6.5 15.5 7.5 8.5 10.5 8.5C13.5 8.5 14 17 16.5 17C18.5 17 19.2 12.5 20.5 12.5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="20.5" cy="12.5" r="1.75" fill="currentColor" />
          </svg>
        </div>
        <div className="relative flex flex-col leading-none">
          <span className="text-foreground text-base font-black tracking-tight">Proinsight</span>
          <span className="text-muted-foreground mt-0.5 font-mono text-[9px] tracking-[0.18em] uppercase">
            Performance Lab
          </span>
        </div>
      </div>

      <TenantSwitcher />

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
        {sections.map((section, sectionIdx) => (
          <section
            key={section.label}
            className={cn(sectionIdx > 0 && 'border-t border-border/60 pt-4')}
          >
            <h2 className="text-muted-foreground/75 mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em]">
              {section.label}
            </h2>
            <div className="flex flex-col gap-1">
              {section.items.map(({ to, icon: Icon, label }) => {
                const active = isActive(to)
                return (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    className={cn(
                      'group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all duration-150 active:scale-[0.98]',
                      active
                        ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                        : 'text-muted-foreground font-medium hover:bg-muted/80 hover:text-foreground',
                    )}
                  >
                    <Icon
                      size={18}
                      className={cn(
                        'shrink-0 transition-colors',
                        active ? 'text-primary-foreground' : 'text-muted-foreground group-hover:text-foreground',
                      )}
                    />
                    <span className="truncate">{label}</span>
                  </NavLink>
                )
              })}
            </div>
          </section>
        ))}

        {isSuperAdmin && (
          <section className="border-t border-border/60 pt-4">
            <h2 className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-500">
              Super Admin
            </h2>
            <div className="flex flex-col gap-1">
              <NavLink
                to="/sys-internal/x89-vault"
                className={cn(
                  'relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors duration-150 active:scale-[0.98]',
                  isActive('/sys-internal/x89-vault')
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold'
                    : 'text-muted-foreground font-medium hover:bg-muted/80 hover:text-foreground',
                )}
              >
                <ShieldAlert
                  size={18}
                  className={cn('shrink-0', isActive('/sys-internal/x89-vault') ? 'text-amber-500' : 'text-amber-500/70')}
                />
                <div className="flex flex-col items-start leading-tight">
                  <span>System Vault</span>
                  <span className="text-[10px] opacity-60">Governança & Tenants</span>
                </div>
              </NavLink>
            </div>
          </section>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-border/70 px-5 py-3.5">
        <span className="text-muted-foreground/70 font-mono text-[10px] tracking-[0.14em] uppercase">
          Proinsight
        </span>
        <span className="text-muted-foreground/70 font-mono text-[10px] tabular-nums">
          v1.0
        </span>
      </div>
    </aside>
  )
}
