import type { ComponentType } from 'react'
import { IconHeartRateMonitor, IconBolt, IconBarbell, IconWeight, IconYoga, IconWalk } from '@tabler/icons-react'

type IconComponent = ComponentType<{ size?: number; className?: string }>

export const CATEGORY_ICON: Record<string, IconComponent> = {
  VO2_MAX: IconHeartRateMonitor,
  IMC: IconWeight,
  BIOIMPEDANCIA: IconBolt,
  COMPOSICAO_CORPORAL: IconWeight,
  FORCA: IconBarbell,
  FLEXIBILIDADE: IconYoga,
  FUNCIONAL: IconWalk,
}

export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}