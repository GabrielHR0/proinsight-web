import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { clienteService } from '@/services/cliente-service'
import type { Cliente } from '@/types/cliente'
import type { AvaliacaoHistorico } from '@/types/avaliacao'
import { LaudoDispatcher } from '@/features/laudos/laudo-dispatcher'

export interface LaudoPrintButtonProps {
  cliente?: Cliente
  clienteId?: string
  clienteNome?: string
  avaliacao?: AvaliacaoHistorico
  avaliacoes?: AvaliacaoHistorico[]
  trigger?: React.ReactNode
}

export function LaudoPrintButton({
  cliente: clienteProp,
  clienteId,
  clienteNome,
  avaliacao,
  avaliacoes: avaliacoesProp = [],
  trigger,
}: LaudoPrintButtonProps) {
  const [shouldPrint, setShouldPrint] = useState(false)

  const effectiveClienteId = clienteProp?.id ?? clienteId

  // Carrega o cliente se apenas o id foi fornecido
  const { data: fetchedCliente } = useQuery({
    queryKey: ['cliente', effectiveClienteId],
    queryFn: () => clienteService.buscarPorId(effectiveClienteId!),
    enabled: !clienteProp && !!effectiveClienteId && shouldPrint,
  })

  // Carrega as avaliações se não foram fornecidas
  const { data: fetchedAvaliacoes } = useQuery({
    queryKey: ['cliente', effectiveClienteId, 'avaliacoes'],
    queryFn: () => clienteService.listarAvaliacoes(effectiveClienteId!),
    enabled: avaliacoesProp.length === 0 && !avaliacao && !!effectiveClienteId && shouldPrint,
  })

  const cliente: Cliente = clienteProp ?? fetchedCliente ?? {
    id: effectiveClienteId ?? 'cliente_default',
    fullName: clienteNome ?? 'Aluno',
    email: '',
    phone: '',
    cpf: '',
    ativo: true,
  }

  const todasAvaliacoes: AvaliacaoHistorico[] = avaliacoesProp.length > 0
    ? avaliacoesProp
    : (fetchedAvaliacoes ?? (avaliacao ? [avaliacao] : []))

  // Se não foi passada uma avaliação específica, usa a mais recente
  const desc = [...todasAvaliacoes].sort((a, b) =>
    (b.data_avaliacao ?? '').localeCompare(a.data_avaliacao ?? '')
  )
  const avaliacaoParaImprimir = avaliacao ?? desc[0]

  const handlePrintClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setShouldPrint(true)
  }

  // Quando o estado de impressão é acionado e os dados estão prontos, dispara o print real
  useEffect(() => {
    if (!shouldPrint) return

    // Dá um ciclo para o React renderizar o portal no DOM
    const timer = setTimeout(() => {
      window.print()
      setShouldPrint(false)
    }, 80)

    return () => clearTimeout(timer)
  }, [shouldPrint, cliente, avaliacaoParaImprimir])

  return (
    <>
      {trigger ? (
        React.isValidElement(trigger) ? (
          React.cloneElement(trigger as React.ReactElement<{ onClick?: (e: React.MouseEvent) => void }>, {
            onClick: handlePrintClick,
          })
        ) : (
          <span onClick={handlePrintClick}>{trigger}</span>
        )
      ) : (
        <Button
          type="button"
          onClick={handlePrintClick}
          variant="outline"
          className="h-auto rounded-xl border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground shadow-xs transition-all hover:bg-muted"
        >
          <Printer size={15} className="mr-1.5" />
          Imprimir
        </Button>
      )}

      {/* PORTAL DE IMPRESSÃO DIRETO NO BODY (OCULTO EM TELA, VISÍVEL APENAS NO PRINT) */}
      {shouldPrint &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="laudo-a4-document">
            <LaudoDispatcher
              cliente={cliente}
              avaliacao={avaliacaoParaImprimir}
              todasAvaliacoes={todasAvaliacoes}
            />
          </div>,
          document.body
        )}
    </>
  )
}

// Mantém export compatível com os imports existentes
export { LaudoPrintButton as LaudoPrintModal }
