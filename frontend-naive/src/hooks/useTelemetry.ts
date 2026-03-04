import { useState, useEffect, useRef } from 'react'

export default function useTelemetry(tradeCount: number) {
  const [fps, setFps] = useState(0)
  const [tradesPerSec, setTradesPerSec] = useState(0)
  const renderCount = useRef(0)

  const tradeCountRef = useRef(0)
  tradeCountRef.current = tradeCount

  // FPS = rAF frames where new trade data was painted.
  // rAF fires once per browser paint. We only count it if tradeCount
  // changed since the last frame — meaning React committed new data
  // to the DOM and the browser actually painted it.
  // If React renders 20x but the browser only paints 5 frames,
  // this correctly reports 5.
  useEffect(() => {
    let paintedFrames = 0
    let lastSeenTradeCount = 0
    let lastTradeCountForRate = 0
    let lastTime = performance.now()
    let rafId: number

    function tick() {
      const currentTradeCount = tradeCountRef.current
      if (currentTradeCount !== lastSeenTradeCount) {
        paintedFrames++
        lastSeenTradeCount = currentTradeCount
      }

      const now = performance.now()
      if (now - lastTime >= 1000) {
        setFps(paintedFrames)
        setTradesPerSec(currentTradeCount - lastTradeCountForRate)
        lastTradeCountForRate = currentTradeCount
        paintedFrames = 0
        lastTime = now
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [])

  // Count renders
  renderCount.current++

  return { fps, tradesPerSec, renderCount: renderCount.current }
}
