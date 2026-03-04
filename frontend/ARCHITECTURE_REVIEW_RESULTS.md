# Architecture Review Results

> Analyzed on: 2026-03-04
> Project: dont-crash-dashboard/frontend
> Total components analyzed: 7 (App, DontCrashDashboard, CandlestickPanel, VolumePanel, TickerPanel, TelemetryHud, dataWorker)
> Issues found: 8

## Summary

This is a well-engineered, high-performance real-time dashboard using SharedArrayBuffer, Web Workers, and imperative canvas rendering to achieve 60 FPS under heavy data throughput. The `TradeStreamClient` API class is properly extracted with constructor injection, and the rendering pipeline is split into per-panel modules with shared constants and helpers. The main architectural weaknesses are: (1) `useRenderLoop` is a god-hook that orchestrates data reading, scroll computation, and three separate rendering dispatches in a single frame callback; (2) the three `renderCallback.ts` files are near-identical boilerplate begging for a generic abstraction; and (3) `TelemetryHud` mixes abstraction levels by repeating a structural pattern five times instead of composing named sub-components.

## Issues

### ISSUE-1: useRenderLoop god-hook mixes data reading, scroll math, and render dispatch

**Severity**: High
**Principle**: SLA Violation
**Location**: `src/hooks/useRenderLoop.ts`

The `frame()` function inside `useRenderLoop` operates at three different abstraction levels in a single callback: it reads raw candle data from the SharedArrayBuffer via `readCandles`, computes a smooth scroll offset from timestamps, and then dispatches rendering to three different panel renderers. This makes the function ~50 lines long and couples the render loop to the specifics of every panel type. Adding a new panel (e.g., depth chart) requires modifying this hook rather than composing in a new renderer.

#### Current (Bad)
```tsx
function frame() {
  fpsCountRef.current++;
  const cursor = Atomics.load(controlView, CTRL_CURSOR);

  // Scroll offset calculation (low-level timestamp math)
  let scrollOffset = 0;
  if (cursor >= 0) {
    const latestSlot = ((cursor % RING_SIZE) + RING_SIZE) % RING_SIZE;
    const latestTimestamp = dataView[latestSlot * CANDLE_FIELDS];
    const progress = Math.min((Date.now() - latestTimestamp) / CANDLE_INTERVAL_MS, 1);
    scrollOffset = progress * 8;
  }
  // ...
  // Data reading
  const candles: Candle[] = readCandles(dataView, cursor, count);
  frameData = { candles, scrollOffset, priceRange: computePriceRange(candles) };

  // Dispatch to 3 renderers
  if (candleCanvas && p.candles && frameData) {
    renderCandlestickFrame(candleCanvas, frameData, p);
  }
  // ... volume, ticker dispatches
}
```

#### Recommended (Good)
```tsx
// src/shared/rendering/scrollOffset.ts
export function computeScrollOffset(
  dataView: Float64Array, cursor: number
): number {
  if (cursor < 0) return 0;
  const latestSlot = ((cursor % RING_SIZE) + RING_SIZE) % RING_SIZE;
  const latestTimestamp = dataView[latestSlot * CANDLE_FIELDS];
  const progress = Math.min((Date.now() - latestTimestamp) / CANDLE_INTERVAL_MS, 1);
  return progress * CANDLE_STRIDE;
}

// useRenderLoop.ts — frame() becomes a thin orchestrator
function frame() {
  fpsCountRef.current++;
  const cursor = Atomics.load(controlView, CTRL_CURSOR);
  const scrollOffset = computeScrollOffset(dataView, cursor);

  const frameData = buildFrameData(dataView, cursor, scrollOffset, maxWidth);
  for (const renderer of activeRenderers) {
    renderer(frameData);
  }
  rafIdRef.current = requestAnimationFrame(frame);
}
```

**Why this is better**: The hook becomes a thin orchestrator. Scroll offset math, frame data assembly, and per-panel rendering are each at a single abstraction level and independently testable.

---

### ISSUE-2: Three near-identical renderCallback.ts files

**Severity**: Medium
**Principle**: Code Duplication
**Location**: `src/components/CandlestickPanel/renderCallback.ts`, `src/components/VolumePanel/renderCallback.ts`, `src/components/TickerPanel/renderCallback.ts`

All three `renderCallback.ts` files follow the same pattern: call `sizeCanvas(canvas)`, get the 2D context, and pass it to a renderer function. The only differences are the renderer function called and the parameters forwarded. This is a repeated boilerplate pattern that will be duplicated again for every new panel type.

#### Current (Bad)
```tsx
// CandlestickPanel/renderCallback.ts
export function renderCandlestickFrame(canvas: HTMLCanvasElement, frameData: CandleFrameData, panels: PanelState): void {
  const { w, h } = sizeCanvas(canvas);
  const ctx = canvas.getContext('2d')!;
  // ...draw calls
}

// VolumePanel/renderCallback.ts
export function renderVolumeFrame(canvas: HTMLCanvasElement, frameData: CandleFrameData): void {
  const { w, h } = sizeCanvas(canvas);
  const ctx = canvas.getContext('2d')!;
  // ...draw calls
}

// TickerPanel/renderCallback.ts
export function renderTickerFrame(canvas: HTMLCanvasElement, trades: TickerTrade[]): void {
  const { w, h } = sizeCanvas(canvas);
  const ctx = canvas.getContext('2d')!;
  // ...draw calls
}
```

#### Recommended (Good)
```tsx
// src/shared/rendering/canvasUtils.ts
export function withCanvasContext(
  canvas: HTMLCanvasElement,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): void {
  const { w, h } = sizeCanvas(canvas);
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
}

// CandlestickPanel/renderCallback.ts — one-liner
export function renderCandlestickFrame(canvas: HTMLCanvasElement, frameData: CandleFrameData, panels: PanelState): void {
  withCanvasContext(canvas, (ctx, w, h) => {
    drawCandlesticks(ctx, w, h, frameData.candles, frameData.scrollOffset, frameData.priceRange);
    if (panels.vrvp) drawVRVP(ctx, w, h, frameData.candles, frameData.priceRange);
  });
}
```

**Why this is better**: The `sizeCanvas` + `getContext` boilerplate is written once. Each render callback becomes a thin adapter calling domain-specific draw functions, and new panels inherit correct DPR handling automatically.

---

### ISSUE-3: TelemetryHud mixes abstraction levels with repeated structural pattern

**Severity**: Medium
**Principle**: SLA Violation
**Location**: `src/components/TelemetryHud/TelemetryHud.tsx`

The HUD renders five distinct groups (System Status, Live FPS, Ingestion Rate, Buffer Health, Panel Toggles), each with identical structural markup (`<div className="hud-group">` -> `<div className="hud-group-title">` -> `<div className="hud-status-row">`). The component mixes the high-level concept of "which HUD groups exist" with the low-level wrapper markup for each group. This makes it ~60 lines when the semantic content is much simpler.

#### Current (Bad)
```tsx
return (
  <div className="telemetry-hud">
    <div className="hud-group">
      <div>
        <div className="hud-group-title">System Status</div>
        <div className="hud-status-row">
          <span className={`hud-dot ${wsClass}`} />
          <span className={`hud-status-text ${wsClass}`}>
            {telemetry.wsStatus === 'open' ? 'CONNECTED' : telemetry.wsStatus.toUpperCase()}
          </span>
        </div>
      </div>
    </div>
    <div className="hud-group">
      <div>
        <div className="hud-group-title">Live FPS</div>
        <div className="hud-status-row">
          {/* ... */}
        </div>
      </div>
    </div>
    {/* ...3 more groups with identical wrapper structure */}
  </div>
);
```

#### Recommended (Good)
```tsx
function HudGroup({ title, children, className }: {
  title: string; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={`hud-group ${className ?? ''}`}>
      <div>
        <div className="hud-group-title">{title}</div>
        <div className="hud-status-row">{children}</div>
      </div>
    </div>
  );
}

// TelemetryHud JSX becomes:
return (
  <div className="telemetry-hud">
    <HudGroup title="System Status">
      <span className={`hud-dot ${wsClass}`} />
      <span className={`hud-status-text ${wsClass}`}>...</span>
    </HudGroup>
    <HudGroup title="Live FPS">
      <span className={`hud-big-value${fpsClass}`}>{telemetry.fps}</span>
      <span className="hud-sub">Target 60 FPS</span>
    </HudGroup>
    {/* ... */}
  </div>
);
```

**Why this is better**: The wrapper markup is written once. Each HUD group's JSX contains only the semantically unique content, and the component reads like a list of dashboard indicators.

---

### ISSUE-4: Panel components are empty shells disconnected from their rendering

**Severity**: Medium
**Principle**: Poor Component API
**Location**: `src/components/CandlestickPanel/CandlestickPanel.tsx`, `src/components/VolumePanel/VolumePanel.tsx`, `src/components/TickerPanel/TickerPanel.tsx`

The three panel components are pure markup wrappers that expose a canvas ref via `forwardRef`, but they have zero knowledge of what gets drawn on their canvas. All rendering is driven externally by `useRenderLoop`, which imports render callbacks and dispatches to each canvas. This means the component and its rendering logic are split across different directories with no explicit connection. The component "owns" its canvas element but not its visual behavior.

#### Current (Bad)
```tsx
// CandlestickPanel.tsx — knows nothing about rendering
export const CandlestickPanel = forwardRef<HTMLCanvasElement>(
  function CandlestickPanel(_props, ref) {
    return (
      <div className="chart-panel">
        <span className="chart-title">Candlestick Chart</span>
        <canvas ref={ref} />
      </div>
    );
  }
);

// useRenderLoop.ts — owns the rendering externally
import { renderCandlestickFrame } from '../components/CandlestickPanel/renderCallback';
// ...
if (candleCanvas && p.candles && frameData) {
  renderCandlestickFrame(candleCanvas, frameData, p);
}
```

#### Recommended (Good)
```tsx
// CandlestickPanel.tsx — owns its rendering callback
interface CandlestickPanelProps {
  frameData: CandleFrameData | null;
  panels: PanelState;
}

export const CandlestickPanel = forwardRef<HTMLCanvasElement, CandlestickPanelProps>(
  function CandlestickPanel({ frameData, panels }, ref) {
    // Imperative draw call is still driven externally via ref,
    // but the render callback is co-located with the component
    return (
      <div className="chart-panel">
        <span className="chart-title">Candlestick Chart</span>
        <canvas ref={ref} />
      </div>
    );
  }
);

// Export the render callback from the same module boundary
export { renderCandlestickFrame } from './renderCallback';
```

**Why this is better**: The component's render callback is discoverable from its module. A developer looking at `CandlestickPanel/` finds both the DOM structure and the canvas rendering logic in one place, rather than having to trace `useRenderLoop` imports to understand what the panel draws.

---

### ISSUE-5: Hardcoded color in ticker renderer bypasses shared constants

**Severity**: Low
**Principle**: Code Duplication
**Location**: `src/components/TickerPanel/renderer.ts`

The `drawTicker` function uses an inline `'#0c0c14'` for the background color instead of importing `BG_COLOR` from the shared constants module. The CSS file also uses `#0c0c14` for `.ticker-panel` background. This means the ticker's background color is defined in three places (CSS, renderer, and the shared constant is `#0b0b12` which is actually a *different* shade), creating a subtle inconsistency.

#### Current (Bad)
```tsx
// TickerPanel/renderer.ts
export function drawTicker(ctx: CanvasRenderingContext2D, w: number, h: number, trades: TickerTrade[]) {
  ctx.fillStyle = '#0c0c14';  // hardcoded, differs from BG_COLOR (#0b0b12)
  ctx.fillRect(0, 0, w, h);
  // ...
}
```

#### Recommended (Good)
```tsx
// shared/rendering/constants.ts
export const BG_COLOR = '#0b0b12';
export const TICKER_BG_COLOR = '#0c0c14';

// TickerPanel/renderer.ts
import { TICKER_BG_COLOR } from '../../shared/rendering/constants';

export function drawTicker(ctx: CanvasRenderingContext2D, w: number, h: number, trades: TickerTrade[]) {
  ctx.fillStyle = TICKER_BG_COLOR;
  ctx.fillRect(0, 0, w, h);
  // ...
}
```

**Why this is better**: All color values are defined in one file. When the design system changes, there is a single source of truth to update.

---

### ISSUE-6: useRenderLoop couples to all panel types via direct imports

**Severity**: Medium
**Principle**: Unclear Data Flow
**Location**: `src/hooks/useRenderLoop.ts`

The render loop hook directly imports `renderCandlestickFrame`, `renderVolumeFrame`, and `renderTickerFrame`. Adding a new panel requires modifying the hook, adding a new canvas ref, and threading it through the params interface. The hook should not need to know about every panel type -- it should receive a list of render targets.

#### Current (Bad)
```tsx
// useRenderLoop.ts
import { renderCandlestickFrame } from '../components/CandlestickPanel/renderCallback';
import { renderVolumeFrame } from '../components/VolumePanel/renderCallback';
import { renderTickerFrame } from '../components/TickerPanel/renderCallback';

// ...inside frame():
if (candleCanvas && p.candles && frameData) {
  renderCandlestickFrame(candleCanvas, frameData, p);
}
if (volumeCanvas && p.volume && frameData) {
  renderVolumeFrame(volumeCanvas, frameData);
}
if (tickerCanvas && p.ticker) {
  renderTickerFrame(tickerCanvas, tickerTradesRef.current);
}
```

#### Recommended (Good)
```tsx
// Define a renderer registration type
interface PanelRenderer {
  canvas: RefObject<HTMLCanvasElement | null>;
  enabled: () => boolean;
  render: (canvas: HTMLCanvasElement, frameData: CandleFrameData | null, extra: RenderContext) => void;
}

// useRenderLoop accepts a list of renderers
export function useRenderLoop({ renderers, ...dataParams }: UseRenderLoopParams) {
  // ...inside frame():
  for (const r of renderers) {
    const canvas = r.canvas.current;
    if (canvas && r.enabled()) {
      r.render(canvas, frameData, context);
    }
  }
}
```

**Why this is better**: The render loop becomes a generic animation driver. Panel types are registered at the composition root (DontCrashDashboard), so adding/removing panels does not touch the hook.

---

### ISSUE-7: DontCrashDashboard manages refs and wiring that belong in a composition hook

**Severity**: Low
**Principle**: SLA Violation
**Location**: `src/DontCrashDashboard.tsx`

The page component allocates three canvas refs, builds a `canvasRefs` memo object, manages `panelsRef` synchronization, and threads everything through three hooks. This is ~20 lines of plumbing that obscures the page's actual responsibility: composing the layout. A `useDashboard` composition hook could encapsulate the ref wiring and hook orchestration.

#### Current (Bad)
```tsx
export default function DontCrashDashboard({ wsEndpoint }: { wsEndpoint: string }) {
  const candleCanvasRef = useRef<HTMLCanvasElement>(null);
  const volumeCanvasRef = useRef<HTMLCanvasElement>(null);
  const tickerCanvasRef = useRef<HTMLCanvasElement>(null);

  const [panels, setPanels] = useState<PanelState>({ candles: true, volume: true, ticker: true, vrvp: true });
  const panelsRef = useRef(panels);
  panelsRef.current = panels;

  const canvasRefs = useMemo(() => ({
    candle: candleCanvasRef, volume: volumeCanvasRef, ticker: tickerCanvasRef,
  }), []);

  const { controlViewRef, dataViewRef, tickerTradesRef, statsRef, workerReady } =
    useTradeStream(wsEndpoint);
  const { fpsCountRef } = useRenderLoop({ controlViewRef, dataViewRef, tickerTradesRef, panelsRef, canvasRefs, enabled: workerReady });
  const telemetry = useTelemetry({ controlViewRef, statsRef, fpsCountRef, enabled: workerReady });
  // ...JSX
}
```

#### Recommended (Good)
```tsx
// src/hooks/useDashboard.ts
export function useDashboard(wsEndpoint: string) {
  const candleCanvasRef = useRef<HTMLCanvasElement>(null);
  const volumeCanvasRef = useRef<HTMLCanvasElement>(null);
  const tickerCanvasRef = useRef<HTMLCanvasElement>(null);
  // ... all ref wiring, hook orchestration ...
  return { candleCanvasRef, volumeCanvasRef, tickerCanvasRef, panels, setPanels, telemetry };
}

// DontCrashDashboard.tsx — pure layout composition
export default function DontCrashDashboard({ wsEndpoint }: { wsEndpoint: string }) {
  const { candleCanvasRef, volumeCanvasRef, tickerCanvasRef, panels, setPanels, telemetry } =
    useDashboard(wsEndpoint);

  return (
    <div className="dashboard-container">
      <TelemetryHud telemetry={telemetry} panels={panels} onTogglePanel={...} />
      {/* ...panels */}
    </div>
  );
}
```

**Why this is better**: The page component becomes a pure layout template. All imperative ref wiring and hook coordination is hidden behind a single composition hook, making the page readable at a glance.

---

### ISSUE-8: panelsRef mirror pattern is error-prone

**Severity**: Low
**Principle**: Poor Component API
**Location**: `src/DontCrashDashboard.tsx`

The `panelsRef` is manually synchronized with the `panels` state on every render (`panelsRef.current = panels`). This is a known pattern for reading state in `requestAnimationFrame` callbacks without triggering re-renders, but it is fragile -- if a developer accidentally reads the stale ref or forgets the sync line after refactoring, the render loop will use outdated panel visibility flags.

#### Current (Bad)
```tsx
const [panels, setPanels] = useState<PanelState>({
  candles: true, volume: true, ticker: true, vrvp: true,
});
const panelsRef = useRef(panels);
panelsRef.current = panels; // must remember to sync every render
```

#### Recommended (Good)
```tsx
// src/hooks/useLatestRef.ts
export function useLatestRef<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

// DontCrashDashboard.tsx
const [panels, setPanels] = useState<PanelState>({ ... });
const panelsRef = useLatestRef(panels);
```

**Why this is better**: The sync pattern is encapsulated and named. It cannot be accidentally omitted during refactoring, and the intent is self-documenting.

---

## Recommendations Summary

| Priority | Issue | Effort | Impact |
|----------|-------|--------|--------|
| 1 | ISSUE-1: Extract scroll offset + frame data assembly from useRenderLoop | Low | High |
| 2 | ISSUE-6: Decouple useRenderLoop from specific panel types | Med | High |
| 3 | ISSUE-3: Extract HudGroup wrapper in TelemetryHud | Low | Med |
| 4 | ISSUE-2: Generalize renderCallback boilerplate with withCanvasContext | Low | Med |
| 5 | ISSUE-4: Co-locate panel render callbacks with their components explicitly | Low | Med |
| 6 | ISSUE-7: Extract useDashboard composition hook | Med | Med |
| 7 | ISSUE-5: Move hardcoded ticker color to shared constants | Low | Low |
| 8 | ISSUE-8: Extract useLatestRef utility hook | Low | Low |

## Architecture Health Score

| Criterion | Score (1-5) | Notes |
|-----------|-------------|-------|
| Single Level of Abstraction | 3 | Page JSX is clean, but useRenderLoop frame() mixes data reading, scroll math, and 3 render dispatches; TelemetryHud repeats wrapper markup |
| Component API Design | 3 | Panel components accept zero props (just a forwarded ref) and have no connection to their rendering logic; TelemetryHud API is well-typed |
| Data Flow Clarity | 4 | Excellent Worker -> SAB -> rAF -> Canvas pipeline; ref-based data avoids re-renders; but render loop is coupled to all panel types |
| API Abstraction Layer | 5 | TradeStreamClient is a proper class with constructor injection and callbacks; ringBufferReader is cleanly separated; dataWorker protocol is encapsulated |
| App Layout / Shell | 4 | Single full-screen dashboard with CSS Grid layout; panel visibility toggles work well; no multi-page routing needed |
| Code Duplication | 3 | Three nearly identical renderCallback.ts files; TelemetryHud repeats hud-group wrapper structure 5 times; hardcoded color in ticker renderer |
| Composition Patterns | 3 | Good hook chain (stream -> render loop -> telemetry); but page manages excessive ref wiring, and render loop is a monolithic dispatcher rather than a composable animation driver |
| **Overall** | **3.5** | **Strong performance architecture with proper API abstraction (TradeStreamClient class) and clean data flow. Main gaps are the god-hook render loop, duplicated boilerplate across panels, and missed composition opportunities in TelemetryHud and the page component.** |
