import type { PanelKey } from '../types'

const PANEL_LABELS: PanelKey[] = ['candles', 'volume', 'vrvp', 'ticker']

interface PanelTogglesProps {
  panels: Record<PanelKey, boolean>
  onToggle: (key: PanelKey) => void
}

export default function PanelToggles({ panels, onToggle }: PanelTogglesProps) {
  return (
    <div className="hud-toggles">
      {PANEL_LABELS.map(key => (
        <button
          key={key}
          className={`toggle-btn ${panels[key] ? 'active' : ''}`}
          onClick={() => onToggle(key)}
        >
          {key.charAt(0).toUpperCase() + key.slice(1)}
        </button>
      ))}
    </div>
  )
}
