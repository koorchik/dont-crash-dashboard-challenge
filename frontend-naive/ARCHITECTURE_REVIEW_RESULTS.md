# Architecture Review Results

> Analyzed on: 2026-03-04
> Project: frontend-naive (Don't Crash Dashboard — Naive Implementation)
> Total components analyzed: 5 (+ 3 hooks, 1 types file)
> Issues found: 4

## Summary

The page-level composition in `App.tsx` is clean — it operates at a single abstraction level, composing domain components with minimal inline logic. The main structural weakness is the absence of an API abstraction layer: `useTradeStream` directly manages the WebSocket connection, binary protocol decoding, and candle aggregation in a single hook. A secondary issue is duplicated chart layout constants across two chart components.

## Issues

### ISSUE-1: useTradeStream directly manages WebSocket connection and binary protocol

**Severity**: High
**Principle**: Missing API Abstraction
**Location**: `src/hooks/useTradeStream.ts`

The hook creates a `new WebSocket()`, handles binary frame decoding, aggregates candle buckets, samples ticker trades, and manages three pieces of React state. Connection lifecycle and protocol decoding are infrastructure concerns that belong in a service class. If the transport changes (e.g., Server-Sent Events, REST polling, or a different binary format), every line of this hook is at risk.

#### Current (Bad)

```tsx
// useTradeStream.ts — one hook owns everything
export default function useTradeStream(wsEndpoint: string) {
  const [candles, setCandles] = useState<Candle[]>([])
  // ...

  const handleMessage = useCallback((event: MessageEvent) => {
    const newTrades = decodeTrades(event.data as ArrayBuffer) // protocol concern
    // ... candle aggregation, ticker sampling ...
  }, [])

  useEffect(() => {
    const ws = new WebSocket(wsEndpoint) // connection concern
    ws.binaryType = 'arraybuffer'
    ws.onmessage = handleMessage
    return () => ws.close()
  }, [wsEndpoint, handleMessage])

  return { candles, tickerTrades, tradeCount }
}
```

#### Recommended (Good)

```tsx
// api/TradeStreamApi.ts — owns connection + protocol
class TradeStreamApi {
  private ws: WebSocket | null = null

  constructor(private endpoint: string) {}

  connect(onTrades: (trades: Trade[]) => void) {
    this.ws = new WebSocket(this.endpoint)
    this.ws.binaryType = 'arraybuffer'
    this.ws.onmessage = (e) => onTrades(decodeTrades(e.data as ArrayBuffer))
    this.ws.onerror = (err) => console.error('WebSocket error:', err)
  }

  disconnect() { this.ws?.close() }
}

// hooks/useTradeStream.ts — only React state + business logic
export default function useTradeStream(wsEndpoint: string) {
  const [candles, setCandles] = useState<Candle[]>([])
  // ...

  const processTrades = useCallback((newTrades: Trade[]) => {
    // candle aggregation, ticker sampling — pure business logic
  }, [])

  useEffect(() => {
    const api = new TradeStreamApi(wsEndpoint)
    api.connect(processTrades)
    return () => api.disconnect()
  }, [wsEndpoint, processTrades])

  return { candles, tickerTrades, tradeCount }
}
```

**Why this is better**: The transport layer (WebSocket, binary framing) is isolated in a testable class. The hook focuses only on transforming decoded trades into React state. Swapping to a different data source means changing one file, not touching any hook logic.

---

### ISSUE-2: Duplicated chart layout constants

**Severity**: Medium
**Principle**: Code Duplication
**Location**: `src/components/CandlestickChart.tsx`, `src/components/VolumeChart.tsx`

Both chart components independently define `MAX_VISIBLE`, `CANDLE_WIDTH`, `CANDLE_GAP`, `CANDLE_STEP`, and both compute `xOffset` with the same formula. If the candle width or visible count changes, two files must be updated in lockstep.

#### Current (Bad)

```tsx
// CandlestickChart.tsx
const MAX_VISIBLE = 200
const CANDLE_WIDTH = 4
const CANDLE_GAP = 1
const CANDLE_STEP = CANDLE_WIDTH + CANDLE_GAP
const CHART_WIDTH = MAX_VISIBLE * CANDLE_STEP

// VolumeChart.tsx — identical definitions
const MAX_VISIBLE = 200
const CANDLE_WIDTH = 4
const CANDLE_GAP = 1
const CANDLE_STEP = CANDLE_WIDTH + CANDLE_GAP
const CHART_WIDTH = MAX_VISIBLE * CANDLE_STEP
```

#### Recommended (Good)

```tsx
// shared/chartConstants.ts
export const MAX_VISIBLE = 200
export const CANDLE_WIDTH = 4
export const CANDLE_GAP = 1
export const CANDLE_STEP = CANDLE_WIDTH + CANDLE_GAP

// CandlestickChart.tsx
import { MAX_VISIBLE, CANDLE_STEP } from '../shared/chartConstants'
const CHART_HEIGHT = 400
const CHART_WIDTH = MAX_VISIBLE * CANDLE_STEP

// VolumeChart.tsx
import { MAX_VISIBLE, CANDLE_STEP } from '../shared/chartConstants'
const CHART_HEIGHT = 120
const CHART_WIDTH = MAX_VISIBLE * CANDLE_STEP
```

**Why this is better**: Chart layout parameters are defined once. Each chart still owns its own height, but shared geometry stays in sync automatically.

---

### ISSUE-3: TelemetryHud mixes telemetry display with panel toggle controls

**Severity**: Medium
**Principle**: Poor Component API
**Location**: `src/components/TelemetryHud.tsx`

This component has 7 props because it handles two unrelated responsibilities: displaying telemetry metrics (FPS, trade count, renders) and providing panel toggle buttons. The toggle buttons are app navigation controls — they have nothing to do with telemetry. This makes the component harder to reuse and harder to read at the page level, where `<TelemetryHud>` suggests "read-only metrics" but actually controls panel visibility.

#### Current (Bad)

```tsx
interface TelemetryHudProps {
  fps: number
  tradeCount: number
  tradesPerSec: number
  candleCount: number
  renderCount: number
  panels: Record<PanelKey, boolean>   // toggle concern
  onToggle: (key: PanelKey) => void   // toggle concern
}

export default function TelemetryHud({
  fps, tradeCount, tradesPerSec, candleCount, renderCount, panels, onToggle,
}: TelemetryHudProps) {
  return (
    <header className="hud">
      <h1>Don't Crash Dashboard (Naive)</h1>
      <div className="hud-toggles">
        {PANEL_LABELS.map(key => (
          <button key={key} className={`toggle-btn ${panels[key] ? 'active' : ''}`}
            onClick={() => onToggle(key)}>
            {key.charAt(0).toUpperCase() + key.slice(1)}
          </button>
        ))}
      </div>
      {/* ...stats... */}
    </header>
  )
}
```

#### Recommended (Good)

```tsx
// App.tsx — page composes both concerns in the header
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
```

**Why this is better**: Each component has a single job. `TelemetryHud` becomes a pure display component (5 props, read-only). `PanelToggles` owns the toggle buttons. The page-level composition makes the header structure obvious.

---

### ISSUE-4: CandlestickChart owns VRVP computation and rendering

**Severity**: Low
**Principle**: SLA Violation
**Location**: `src/components/CandlestickChart.tsx`

The component handles both candlestick rendering and the VRVP (Volume at Price) overlay — including computing `vrvpData` and `vrvpMaxVolume`. VRVP is a conceptually distinct visualization that happens to share the same price axis. Embedding it adds a `showVRVP` prop, two `useMemo` calls, and a second rendering pass to a component that should only render candles.

#### Current (Bad)

```tsx
export default function CandlestickChart({ candles, showVRVP }: CandlestickChartProps) {
  // ...candlestick price calculations...

  const vrvpData = useMemo(() => { /* volume-at-price aggregation */ }, [candles])
  const vrvpMaxVolume = useMemo(() => { /* max scan */ }, [vrvpData])

  return (
    <svg viewBox={...}>
      <g>{candles.map(/* ...candle rects... */)}</g>
      {showVRVP && vrvpData.map(/* ...VRVP bars... */)}
    </svg>
  )
}
```

#### Recommended (Good)

```tsx
// CandlestickChart.tsx — only renders candles
export default function CandlestickChart({ candles }: { candles: Candle[] }) {
  // ...price calculations, candle rendering only...
}

// App.tsx — composes VRVP as a peer concern
{panels.candles && (
  <div className="chart-section candles">
    <CandlestickChart candles={visibleCandles} />
    {panels.vrvp && <VRVPOverlay candles={visibleCandles} />}
  </div>
)}
```

**Why this is better**: `CandlestickChart` has a single responsibility. The VRVP overlay can be toggled, replaced, or extended without touching the candlestick rendering code.

---

## Recommendations Summary

| Priority | Issue | Effort | Impact |
|----------|-------|--------|--------|
| 1 | ISSUE-1: Extract API abstraction from useTradeStream | Medium | High |
| 2 | ISSUE-3: Split TelemetryHud into display + toggles | Low | Medium |
| 3 | ISSUE-2: Extract shared chart constants | Low | Medium |
| 4 | ISSUE-4: Extract VRVP overlay from CandlestickChart | Low | Low |

## Architecture Health Score

| Criterion | Score (1-5) | Notes |
|-----------|-------------|-------|
| Single Level of Abstraction | 4 | App.tsx is clean; CandlestickChart mixes candle + VRVP |
| Component API Design | 3 | Most props are clean; TelemetryHud has 7 props for 2 jobs |
| Data Flow Clarity | 4 | Unidirectional, page owns state, callbacks bubble up properly |
| API Abstraction Layer | 2 | No service layer; WebSocket + binary decoding live in hook |
| App Layout / Shell | 4 | Single-page app; header/charts/ticker grid is clear and well-structured |
| Code Duplication | 3 | Chart constants duplicated; otherwise minimal repetition |
| Composition Patterns | 4 | Hooks are well-separated; children/composition used appropriately |
| **Overall** | **3.4** | Solid component boundaries and data flow. Main gap is the missing API abstraction layer, which would also simplify testability. |
