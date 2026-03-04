export interface Trade {
  timestamp: number
  price: number
  volume: number
  side: 'buy' | 'sell'
}

export interface Candle {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface VRVPDataPoint {
  price: number
  volume: number
}

export type PanelKey = 'candles' | 'volume' | 'vrvp' | 'ticker'

export interface DontCrashDashboardProps {
  wsEndpoint: string
}
