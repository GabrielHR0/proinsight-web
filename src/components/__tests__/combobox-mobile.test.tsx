import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Activity } from 'lucide-react'
import { ComboboxMobile } from '@/components/combobox-mobile'
import type { ComboboxMobileItem } from '@/components/combobox-mobile'

interface DummyItem {
  id: string
  nome: string
  email: string
}

describe('ComboboxMobile', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('não aninha <button> dentro de <button> quando renderActions retorna botão', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const onSelect = vi.fn()
    const onAction = vi.fn()
    const user = userEvent.setup()

    const items: ComboboxMobileItem<DummyItem>[] = [
      {
        data: { id: '1', nome: 'Protocolo VO2', email: 'carlos.antunes@email.com' },
        icon: Activity,
        label: 'Protocolo VO2',
        subtitle: 'carlos.antunes@email.com',
        value: 'Padrão',
      },
    ]

    const { container } = render(
      <ComboboxMobile
        items={items}
        onSelect={onSelect}
        renderActions={(item) => (
          <button type="button" onClick={() => onAction(item)}>
            Favoritar
          </button>
        )}
      />,
    )

    expect(container.querySelector('button button')).toBeNull()
    const nestingWarnings = consoleErrorSpy.mock.calls.filter((args) =>
      args.some((arg) => String(arg).toLowerCase().includes('cannot be a descendant')),
    )
    expect(nestingWarnings).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: /protocolo vo2/i }))
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onAction).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /favoritar/i }))
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('mantém capitalize no label e NÃO aplica capitalize no subtitle', () => {
    const items: ComboboxMobileItem<DummyItem>[] = [
      {
        data: { id: '1', nome: 'carlos antunes', email: 'carlos.antunes@email.com' },
        icon: Activity,
        label: 'carlos antunes',
        subtitle: 'carlos.antunes@email.com',
      },
    ]

    render(<ComboboxMobile items={items} onSelect={vi.fn()} />)

    expect(screen.getByText('carlos antunes')).toHaveClass('capitalize')
    expect(screen.getByText('carlos.antunes@email.com')).not.toHaveClass('capitalize')
  })
})
