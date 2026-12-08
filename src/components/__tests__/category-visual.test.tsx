import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CategoryVisual } from '@/components/category-visual'

describe('CategoryVisual', () => {
  it('renderiza Composição corporal para COMPOSICAO_CORPORAL em vez de Outro', () => {
    render(<CategoryVisual categoria="COMPOSICAO_CORPORAL" />)

    expect(screen.getByText('Composição corporal')).toBeInTheDocument()
    expect(screen.queryByText('Outro')).not.toBeInTheDocument()
  })

  it('renderiza variante compacta e preserva IMC/BIOIMPEDANCIA', () => {
    const { rerender } = render(<CategoryVisual categoria="COMPOSICAO_CORPORAL" compact />)
    expect(screen.getByText('Composição corporal')).toBeInTheDocument()

    rerender(<CategoryVisual categoria="IMC" />)
    expect(screen.getByText('IMC')).toBeInTheDocument()

    rerender(<CategoryVisual categoria="BIOIMPEDANCIA" />)
    expect(screen.getByText('Bioimpedância')).toBeInTheDocument()
  })
})
