import { useState, useCallback } from 'react'
import type { PanelKey } from '../types'

export default function usePanelToggles(defaults: Record<PanelKey, boolean>) {
  const [panels, setPanels] = useState(defaults)
  const toggle = useCallback(
    (key: PanelKey) => setPanels(prev => ({ ...prev, [key]: !prev[key] })),
    [],
  )
  return [panels, toggle] as const
}
