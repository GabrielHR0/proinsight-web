import type { Cliente } from '@/types/cliente'
import { calcularIdade } from '@/features/historico/components/laudo-utils'

interface LaudoHeaderProps {
  tituloProtocolo: string
  subtituloProtocolo?: string
  cliente: Cliente
  dataAvaliacao?: string
  pesoKg?: number
  alturaCm?: number
  tenantNome?: string
  tenantContato?: string
}

export function LaudoHeader({
  tituloProtocolo,
  subtituloProtocolo,
  cliente,
  dataAvaliacao,
  pesoKg,
  alturaCm,
  tenantNome = 'Centro de Treinamento Performance',
  tenantContato = 'São Paulo, SP • ProInsight Athletic System',
}: LaudoHeaderProps) {
  const idade = calcularIdade(cliente.dataNascimento)
  const sexoRotulo = cliente.sexo === 'FEMININO' ? 'Feminino' : cliente.sexo === 'MASCULINO' ? 'Masculino' : '—'

  return (
    <div>
      {/* CABEÇALHO DO TENANT */}
      <header className="flex justify-between items-end border-b-2 border-slate-900 pb-2 mb-3">
        <div>
          <div className="text-[13pt] font-black tracking-tight text-slate-900 uppercase">
            {tenantNome}
          </div>
          <div className="text-[7.5pt] font-medium text-slate-500">
            {tenantContato}
          </div>
        </div>
        <div className="text-right">
          <div className="inline-block bg-[#052224] text-[#00D09E] text-[7pt] font-black px-2 py-0.5 rounded tracking-wider uppercase">
            ProInsight Athletic
          </div>
          <div className="text-[7pt] font-bold text-slate-500 mt-0.5">
            Protocolo: <span className="text-slate-800">{tituloProtocolo}</span>
          </div>
          {subtituloProtocolo && (
            <div className="text-[6pt] text-slate-400 font-medium">{subtituloProtocolo}</div>
          )}
        </div>
      </header>

      {/* DADOS CADASTRAIS DO ALUNO */}
      <section className="grid grid-cols-5 gap-2 bg-slate-50 border border-slate-200 rounded-md p-2.5 mb-3">
        <div className="col-span-2">
          <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-500">Aluno / Avaliado</div>
          <div className="text-[9.5pt] font-black text-slate-900 truncate">{cliente.fullName || '—'}</div>
        </div>
        <div>
          <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-500">Idade / Sexo</div>
          <div className="text-[8.5pt] font-bold text-slate-800">
            {idade != null ? `${idade} anos` : '—'} • {sexoRotulo}
          </div>
        </div>
        <div>
          <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-500">Estatura / Peso</div>
          <div className="text-[8.5pt] font-bold text-slate-800">
            {alturaCm ? `${alturaCm} cm` : '—'} • {pesoKg ? `${pesoKg} kg` : '—'}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[6.5pt] font-bold uppercase tracking-wider text-slate-500">Data Coleta</div>
          <div className="text-[8.5pt] font-bold text-slate-800">{dataAvaliacao || '—'}</div>
        </div>
      </section>
    </div>
  )
}
