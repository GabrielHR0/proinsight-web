import { Link } from 'react-router-dom'
import { Compass, ArrowRight, Sparkles } from 'lucide-react'
import { useAuth } from '@/stores/auth'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export function ExploreFirstBanner() {
  const auth = useAuth()
  const user = auth?.user ?? null
  const isAuthenticated = auth?.isAuthenticated ?? false
  const activeAcademiaId = auth?.activeAcademiaId ?? null

  const isSuperAdmin = Object.values(user?.academiaPermissoes ?? {})
    .flat()
    .includes('SUPER_ADMIN')
  const hasAnyTenant =
    (user?.academiaIds?.length ?? 0) > 0 ||
    Object.keys(user?.academiaPermissoes ?? {}).length > 0

  if (!isAuthenticated || isSuperAdmin || activeAcademiaId || hasAnyTenant) {
    return null
  }

  return (
    <section
      aria-label="Modo Explorar Primeiro"
      className="relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/10 via-background to-muted/40 p-5 shadow-sm transition-all"
    >
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="bg-primary/15 text-primary flex size-11 shrink-0 items-center justify-center rounded-xl shadow-inner">
          <Compass size={22} />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-foreground text-sm md:text-base font-bold">
              Conhecendo o ProInsight
            </h2>
            <Badge variant="secondary" className="gap-1 px-2 text-[10px] font-medium bg-primary/10 text-primary border-primary/20">
              <Sparkles size={11} />
              Modo Explorar Primeiro
            </Badge>
          </div>

          <p className="text-muted-foreground text-xs leading-relaxed max-w-2xl">
            Você está navegando com acesso livre para consultar calculadoras corporais, protocolos científicos e tabelas de referência. Para cadastrar alunos, salvar o histórico e emitir laudos com sua assinatura profissional, ative seu espaço de trabalho.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button asChild size="sm" className="gap-1.5 shadow-sm">
              <Link to="/onboarding" aria-label="Configurar organização">
                Ativar meu espaço
                <ArrowRight size={14} />
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/avaliacoes" aria-label="Explorar protocolos">
                Explorar protocolos
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
