import { useState, useEffect, useRef, useCallback } from 'react'
import type { Trade, Candle } from '../types'
import TradeStreamApi from '../api/TradeStreamApi'

const MAX_CANDLE_BUCKETS = 2000
const MAX_TICKER_TRADES = 500

export default function useTradeStream(wsEndpoint: string) {
  const [candles, setCandles] = useState<Candle[]>([])
  const [tickerTrades, setTickerTrades] = useState<Trade[]>([])
  const [tradeCount, setTradeCount] = useState(0)

  const candleMapRef = useRef(new Map<number, Candle>())
  const tradeCountRef = useRef(0)

  const processTrades = useCallback((newTrades: Trade[]) => {
    const map = candleMapRef.current

    // Incrementally merge new trades into candle buckets
    for (let i = 0; i < newTrades.length; i++) {
      const t = newTrades[i]
      const bucketKey = Math.floor(t.timestamp / 100)

      const existing = map.get(bucketKey)
      if (existing) {
        existing.high = Math.max(existing.high, t.price)
        existing.low = Math.min(existing.low, t.price)
        existing.close = t.price
        existing.volume += t.volume
      } else {
        map.set(bucketKey, {
          time: bucketKey,
          open: t.price,
          high: t.price,
          low: t.price,
          close: t.price,
          volume: t.volume,
        })
      }
    }

    // Prune old buckets if beyond max
    if (map.size > MAX_CANDLE_BUCKETS) {
      const keys = Array.from(map.keys()).sort((a, b) => a - b)
      const toRemove = keys.length - MAX_CANDLE_BUCKETS
      for (let i = 0; i < toRemove; i++) {
        map.delete(keys[i])
      }
    }

    // Update candles state with sorted array
    const sorted = Array.from(map.values()).sort((a, b) => a.time - b.time)
    setCandles(sorted)

    // Track total trade count
    tradeCountRef.current += newTrades.length
    setTradeCount(tradeCountRef.current)

    // Sample highest-volume trade per batch for ticker
    let best = newTrades[0]
    for (let i = 1; i < newTrades.length; i++) {
      if (newTrades[i].volume > best.volume) best = newTrades[i]
    }
    setTickerTrades(prev => [best, ...prev].slice(0, MAX_TICKER_TRADES))
  }, [])

  useEffect(() => {
    const api = new TradeStreamApi(wsEndpoint)
    api.connect(processTrades)
    return () => api.disconnect()
  }, [wsEndpoint, processTrades])

  return { candles, tickerTrades, tradeCount }
}
