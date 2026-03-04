interface TelemetryHudProps {
  fps: number
  tradeCount: number
  tradesPerSec: number
  candleCount: number
  renderCount: number
}

export default function TelemetryHud({
  fps,
  tradeCount,
  tradesPerSec,
  candleCount,
  renderCount,
}: TelemetryHudProps) {
  const fpsClass = fps > 30 ? '' : fps > 15 ? 'warn' : 'danger'

  return (
    <div className="hud-stats">
      <div className="hud-stat">
        <span className="label">FPS</span>
        <span className={`value ${fpsClass}`}>{fps}</span>
      </div>
      <div className="hud-stat">
        <span className="label">Trades</span>
        <span className="value">{tradeCount.toLocaleString()}</span>
      </div>
      <div className="hud-stat">
        <span className="label">Trades/s</span>
        <span className="value">{tradesPerSec.toLocaleString()}</span>
      </div>
      <div className="hud-stat">
        <span className="label">Candles</span>
        <span className="value">{candleCount}</span>
      </div>
      <div className="hud-stat">
        <span className="label">Renders</span>
        <span className="value">{renderCount}</span>
      </div>
    </div>
  )
}
