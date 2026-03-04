import type { Candle } from '../types'
import { MAX_VISIBLE, CANDLE_WIDTH, CANDLE_STEP } from '../shared/chartConstants'

const CHART_HEIGHT = 120
const CHART_WIDTH = MAX_VISIBLE * CANDLE_STEP

interface VolumeChartProps {
  candles: Candle[]
}

export default function VolumeChart({ candles }: VolumeChartProps) {
  const xOffset = (MAX_VISIBLE - candles.length) * CANDLE_STEP

  let volumeMax = 0
  for (const c of candles) {
    if (c.volume > volumeMax) volumeMax = c.volume
  }

  return (
    <div className="chart-section volume">
      <span className="chart-label">Volume</span>
      <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
        <g className="chart-scroll" transform={`translate(${xOffset}, 0)`}>
          {candles.map((c, i) => {
            const x = i * CANDLE_STEP
            const barHeight = volumeMax > 0
              ? (c.volume / volumeMax) * CHART_HEIGHT
              : 0
            const isGreen = c.close > c.open

            return (
              <rect
                key={c.time}
                x={x}
                y={CHART_HEIGHT - barHeight}
                width={CANDLE_WIDTH}
                height={barHeight}
                fill={isGreen ? '#00e67666' : '#ff525266'}
              />
            )
          })}
        </g>
      </svg>
    </div>
  )
}
