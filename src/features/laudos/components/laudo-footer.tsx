interface LaudoFooterProps {
  avaliadorNome?: string
  cref?: string
  hashAutenticacao?: string
  paginaAtual?: number
  totalPaginas?: number
  observacaoLegal?: string
}

export function LaudoFooter({
  avaliadorNome = 'Profissional de Educação Física',
  cref,
  hashAutenticacao = '8f4c2e1b-90a1-4322',
  paginaAtual = 1,
  totalPaginas = 1,
  observacaoLegal = 'Documento emitido conforme Resolução CONFEF. Válido por 90 dias a partir da data de coleta.',
}: LaudoFooterProps) {
  return (
    <footer className="mt-auto pt-2 border-t border-slate-300">
      <div className="flex justify-between items-center text-[6.5pt] text-slate-500">
        <div>
          Avaliador:{' '}
          <strong>
            {avaliadorNome}
            {cref ? ` • ${cref}` : ''}
          </strong>
        </div>
        <div>
          Autenticidade: <strong>proinsight.com.br/v/{hashAutenticacao.slice(0, 8)}</strong> • Pág. {paginaAtual} de {totalPaginas}
        </div>
      </div>
      {observacaoLegal && (
        <div className="text-[5.5pt] text-slate-400 mt-0.5">
          {observacaoLegal}
        </div>
      )}
    </footer>
  )
}
