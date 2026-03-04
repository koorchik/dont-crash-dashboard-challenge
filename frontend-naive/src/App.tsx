import './App.css'
import type { DontCrashDashboardProps } from './types'
import useTradeStream from './hooks/useTradeStream'
import useTelemetry from './hooks/useTelemetry'
import usePanelToggles from './hooks/usePanelToggles'
import PanelToggles from './components/PanelToggles'
import TelemetryHud from './components/TelemetryHud'
import CandlestickChart from './components/CandlestickChart'
import VRVPOverlay from './components/VRVPOverlay'
import VolumeChart from './components/VolumeChart'
import TradeTicker from './components/TradeTicker'

export default function DontCrashDashboard({ wsEndpoint }: DontCrashDashboardProps) {
  const { candles, tickerTrades, tradeCount } = useTradeStream(wsEndpoint)
  const { fps, tradesPerSec, renderCount } = useTelemetry(tradeCount)
  const [panels, toggle] = usePanelToggles({ candles: true, volume: true, vrvp: true, ticker: true })
  const visibleCandles = candles.slice(-200)

  return (
    <div className={panels.ticker ? 'dashboard' : 'dashboard no-ticker'}>
      <header className="hud">
        <h1>Don't Crash Dashboard (Naive)</h1>
        <PanelToggles panels={panels} onToggle={toggle} />
        <TelemetryHud
          fps={fps}
          tradeCount={tradeCount}
          tradesPerSec={tradesPerSec}
          candleCount={candles.length}
          renderCount={renderCount}
        />
      </header>
      <div className="charts">
        {panels.candles && (
          <div className="chart-section candles">
            <span className="chart-label">Price (OHLC)</span>
            <CandlestickChart candles={visibleCandles} />
            {panels.vrvp && <VRVPOverlay candles={visibleCandles} />}
          </div>
        )}
        {panels.volume && <VolumeChart candles={visibleCandles} />}
      </div>
      {panels.ticker && <TradeTicker trades={tickerTrades} />}
    </div>
  )
}
