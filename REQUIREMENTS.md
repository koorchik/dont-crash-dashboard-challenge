# Midterm Project: The "Don't Crash" Dashboard

## Overview

Your objective is to build a client-side web interface (Dashboard) for visualizing high-frequency market trades in extreme real-time. Your application will be subjected to an unthrottled, continuous stream of market data.

Your primary goal is to ingest this massive data stream, perform mathematical aggregations, and render the visualizations smoothly at 60 Frames Per Second (FPS). Standard React state updates (`useState`) for high-frequency data will instantly freeze the browser. You will not know the exact volume of the data until you connect to the API, but be prepared for an overwhelmingly high number of events per second. You must utilize advanced architectural patterns, memory management, and browser APIs to survive the load.

## Data Model (Logical Payload)

The data stream will emit individual trade events. Each event logically represents the following structure:

```json
{
  "timestamp": 1709410048123, 
  "price": 45231.50,         
  "volume": 1.25,            
  "type": 1                  // 1 (Buy) or -1 (Sell)
}

```

*Note: The server emits raw, isolated transactions. All mathematical aggregation required for charting is the strict responsibility of your client application.*

## UI & Functional Requirements

Your dashboard must implement a Dark Mode aesthetic and contain five mandatory panels:

### 1. Main Candlestick Chart

* **Timeframe (Aggregation):** 1 visual candle = 100 milliseconds of real-time data.
* **Logic:** You must group the massive influx of raw trades into 100ms windows and calculate the OHLC metrics (Open, High, Low, Close).
* **Behavior:** The chart must continuously step from right to left. The rightmost candle (representing the current 100ms window) must update dynamically, changing its body and wicks based on incoming trades until its time expires.
* **Color Coding:** Green (Close > Open) and Red (Close < Open).

### 2. Volume Histogram

* **Placement:** Located directly underneath the candlestick chart, sharing the exact same X-axis (time).
* **Logic:** Renders a vertical bar representing the sum of the `volume` field for all trades within that specific 100ms window.
* **Behavior:** Must step left in perfect synchronization with the candlestick chart. The current visual bar must grow dynamically in real-time.

### 3. Trade Ticker (The Tape)

* **Placement:** A vertical sidebar on the right displaying a list of recent individual trades (Time | Price | Volume).
* **Sampling/Throttling (Critical):** It is physically impossible to render the sheer volume of incoming rows per second. You must implement a sampling mechanism so the visual ticker updates no more than 10-20 times per second to remain readable.
* **Behavior:** New trades appear at the top, pushing older rows down. This scrolling illusion must be achieved without triggering massive DOM reflows.

### 4. Telemetry HUD

* **Placement:** A top navigation/status bar updating exactly once per second.
* **Metrics to Display:**
* Current UI FPS (Target: 60).
* Ingestion Rate (Messages processed per second).
* System/Buffer Status.

### 5. VRVP (Visible Range Volume Profile)

* **Placement:** A horizontal histogram drawn on the right edge of the chart area.
* **Logic:** Aggregates total volume traded at each discrete price level, but only for the trades currently visible on screen (i.e., the candles in view).
* **Behavior:** As the chart scrolls left and new candles appear/old ones leave the visible range, the histogram must recalculate to reflect only the visible data.
* **Rendering:** Horizontal bars extending leftward from the right edge, with bar length proportional to volume at that price level.

### Panel Toggle Controls

* The dashboard must include toggle controls (e.g., switches or buttons) for enabling/disabling each of the following panels independently:
  * Main Candlestick Chart
  * Volume Histogram
  * Trade Ticker (The Tape)
  * VRVP
* Toggling a panel off should hide it and reclaim its screen space. Toggling it back on should restore it.
* All panels are enabled by default.

---

## React API & Integration Component

Your code will be evaluated inside a proprietary benchmarking wrapper. You are required to build and export a single React component named `<DontCrashDashboard />`.

Our evaluation library (`@course/survival-arena`) will wrap your component and inject a secure WebSocket endpoint via props.

**Your Component Signature:**

```tsx
export interface DashboardProps {
  /** * The WebSocket URL your Worker should connect to. 
   * Do NOT hardcode localhost. 
   */
  wsEndpoint: string;
}

export default function DontCrashDashboard({ wsEndpoint }: DashboardProps) {
  // Your initialization logic, canvas refs, and worker instantiation goes here
  return (
    <div className="dashboard-container">
      {/* Your UI panels */}
    </div>
  );
}

```

---

## Backend Protocol Specification

### Connection

- **Transport:** WebSocket
- **Default endpoint:** `ws://localhost:8080`
- **Compression:** Disabled (`perMessageDeflate: false`)
- **Message type:** Binary frames only

### Wire Format — 16-Byte Binary Trade

Each binary frame contains N consecutive 16-byte little-endian structs:

| Offset | Size | Type      | Field          | Notes                              |
|--------|------|-----------|-----------------|------------------------------------|
| 0      | 8    | Float64LE | `timestamp`    | `Date.now()` — ms since epoch      |
| 8      | 4    | Float32LE | `price`        | ~44,000–46,000 range               |
| 12     | 4    | Float32LE | `signedVolume` | Positive = buy, negative = sell    |

### Decoding Example

```javascript
const TRADE_SIZE = 16;
const view = new DataView(event.data);

for (let offset = 0; offset < event.data.byteLength; offset += TRADE_SIZE) {
  const timestamp    = view.getFloat64(offset, true);
  const price        = view.getFloat32(offset + 8, true);
  const signedVolume = view.getFloat32(offset + 12, true);

  const side   = signedVolume > 0 ? 'buy' : 'sell';
  const volume = Math.abs(signedVolume);
}
```
---

## Non-Functional Constraints (The Rules)

1. **No Charting Libraries:** You are strictly forbidden from using off-the-shelf charting libraries (e.g., Chart.js, Recharts, Highcharts, D3.js). The visual layer for the charts must be written entirely from scratch. 
2. **Memory Stability:** Your application must run continuously without triggering "Out of Memory" crashes or severe Garbage Collection stutters.
3. **React Usage:** Your dashboard must provide React API

