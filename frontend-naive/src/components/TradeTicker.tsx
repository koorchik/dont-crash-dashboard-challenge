import type { Trade } from '../types'

interface TradeTickerProps {
  trades: Trade[]
}

export default function TradeTicker({ trades }: TradeTickerProps) {
  return (
    <div className="ticker">
      <div className="ticker-header">Live Trades ({trades.length})</div>
      <ul className="ticker-list">
        {trades.map((t, i) => (
          <li key={i} className={t.side}>
            <span className="trade-time">
              {new Date(t.timestamp).toLocaleTimeString(undefined, {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
            <span className="trade-price">{t.price.toFixed(2)}</span>
            <span className="trade-vol">{t.volume.toFixed(4)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
