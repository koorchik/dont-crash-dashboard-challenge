import type { Candle } from '../types'
import { MAX_VISIBLE, CANDLE_WIDTH, CANDLE_STEP } from '../shared/chartConstants'

const CHART_HEIGHT = 400
const CHART_WIDTH = MAX_VISIBLE * CANDLE_STEP

interface CandlestickChartProps {
  candles: Candle[]
}

export default function CandlestickChart({ candles }: CandlestickChartProps) {
  const xOffset = (MAX_VISIBLE - candles.length) * CANDLE_STEP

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

  return (
    <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
      <g className="chart-scroll" transform={`translate(${xOffset}, 0)`}>
        {candles.map((c, i) => {
          const x = i * CANDLE_STEP
          const isGreen = c.close > c.open
          const bodyTop = ((isGreen ? c.close : c.open) - adjustedMin) / adjustedRange
          const bodyBottom = ((isGreen ? c.open : c.close) - adjustedMin) / adjustedRange
          const wickTop = (c.high - adjustedMin) / adjustedRange
          const wickBottom = (c.low - adjustedMin) / adjustedRange
          const color = isGreen ? '#00e676' : '#ff5252'

          const bodyY = (1 - bodyTop) * CHART_HEIGHT
          const bodyH = Math.max(1, (bodyTop - bodyBottom) * CHART_HEIGHT)
          const wickY1 = (1 - wickTop) * CHART_HEIGHT
          const wickY2 = (1 - wickBottom) * CHART_HEIGHT

          return (
            <g key={c.time}>
              <line
                x1={x + CANDLE_WIDTH / 2}
                y1={wickY1}
                x2={x + CANDLE_WIDTH / 2}
                y2={wickY2}
                stroke={color}
                strokeWidth={1}
              />
              <rect
                x={x}
                y={bodyY}
                width={CANDLE_WIDTH}
                height={bodyH}
                fill={color}
              />
            </g>
          )
        })}
      </g>
    </svg>
  )
}
