import { useMemo } from 'react'
import type { Candle } from '../types'
import { MAX_VISIBLE, CANDLE_STEP } from '../shared/chartConstants'

const CHART_HEIGHT = 400
const CHART_WIDTH = MAX_VISIBLE * CANDLE_STEP

interface VRVPOverlayProps {
  candles: Candle[]
}

export default function VRVPOverlay({ candles }: VRVPOverlayProps) {
  let priceMin = Infinity
  let priceMax = -Infinity
  for (const c of candles) {
    if (c.low < priceMin) priceMin = c.low
    if (c.high > priceMax) priceMax = c.high
  }
  const priceRange = priceMax - priceMin || 1
  const padding = priceRange * 0.05
  const adjustedMin = priceMin - padding
  const adjustedRange = priceRange + padding * 2

  const vrvpData = useMemo(() => {
    if (candles.length === 0) return []
    const volumeByPrice = new Map<number, number>()
    for (const candle of candles) {
      const priceLevel = Math.round((candle.high + candle.low) / 2)
      volumeByPrice.set(priceLevel, (volumeByPrice.get(priceLevel) || 0) + candle.volume)
    }
    return Array.from(volumeByPrice.entries())
      .map(([price, volume]) => ({ price, volume }))
      .sort((a, b) => a.price - b.price)
  }, [candles])

  const vrvpMaxVolume = useMemo(() => {
    let max = 0
    for (const d of vrvpData) {
      if (d.volume > max) max = d.volume
    }
    return max
  }, [vrvpData])

  if (vrvpMaxVolume === 0) return null

  return (
    <svg
      className="vrvp-overlay"
      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
    >
      {vrvpData.map(d => {
        const y = (1 - (d.price - adjustedMin) / adjustedRange) * CHART_HEIGHT
        const barWidth = (d.volume / vrvpMaxVolume) * CHART_WIDTH * 0.25
        const barHeight = CHART_HEIGHT / (adjustedRange || 1) * 0.8

        return (
          <rect
            key={d.price}
            x={CHART_WIDTH - barWidth}
            y={y - barHeight / 2}
            width={barWidth}
            height={Math.max(1, barHeight)}
            fill="rgba(100, 180, 255, 0.25)"
            stroke="rgba(100, 180, 255, 0.4)"
            strokeWidth={0.5}
          />
        )
      })}
    </svg>
  )
}
