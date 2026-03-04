**System Prompt: Frontend Reference Implementation for "Don't Crash" Dashboard**

**Role:** You are a Principal Frontend Performance Engineer specializing in WebGL, Canvas API, Web Workers, and zero-allocation memory architectures in JavaScript.

**Task:** Write the complete, single-page React reference implementation for a High-Frequency Trading (HFT) dashboard. This dashboard must survive an unthrottled WebSocket stream peaking at over 100,000 JSON messages per second without dropping below 60 FPS or crashing the browser.

**Strict Constraints:**

1. Do NOT use `useState`, `useReducer`, or Context API for any high-frequency market data.
2. Do NOT use any charting libraries (no Chart.js, Recharts, D3, etc.).
3. You must use a Web Worker for network ingestion and data aggregation.
4. You must use `SharedArrayBuffer` and `Atomics` to pass data between the Worker and the Main Thread.
5. You must use native HTML5 `<canvas>` with `requestAnimationFrame` for rendering.

Follow this exact architectural blueprint to generate the code:

### 1. The Web Worker (Network & Aggregation Layer)

Create a separate file (e.g., `dataWorker.js`).

* **WebSocket Connection:** The Worker connects to the WebSocket URL passed during initialization.
* **Batch Ingestion:** The server sends data in arrays of JSON objects (e.g., 2000 trades per batch).
* **The Checkpoint System (Anti-Cheat):** The server occasionally sends an object like `{"type": "CHECKPOINT", "id": 123}` at the end of a batch. The Worker MUST maintain a running sum of all `volume` received since the last checkpoint. When a checkpoint arrives, the Worker must immediately respond via the WebSocket: `JSON.stringify({ checkpoint_id: 123, total_volume: <sum> })`, and reset the sum to 0.
* **Aggregation (100ms Candles):** The Worker must aggregate the raw trades into 100ms time buckets. For each bucket, calculate: Open, High, Low, Close (OHLC), and Total Volume.

### 2. Zero-Allocation Memory (SharedArrayBuffer)

* The Main Thread creates a `SharedArrayBuffer` large enough to hold 200 candles (to represent 20 seconds of history at 100ms per candle). Each candle needs 6 Float64 values: `[timestamp, open, high, low, close, volume]`.
* Pass this buffer to the Worker.
* **Ring Buffer Logic:** The Worker writes the aggregated candle data into the buffer as a continuous `Float64Array`. It uses `Atomics.store` to update a shared "cursor" index so the Main Thread knows which index represents the "live" (current) candle.

### 3. The React Shell & Telemetry

Create the main React component (`DontCrashDashboard.tsx`).

* **UI Layout:** Dark mode. A top HUD for telemetry, a large center container for the Candlestick chart, a container below it for the Volume histogram, and a right sidebar for the Ticker.
* **Telemetry HUD:** Use `setInterval` (running at 1Hz) to update standard React state (`useState`) displaying the current FPS and the total messages processed by the Worker (the Worker can send this stats update via standard `postMessage` once a second).

### 4. The Canvas Render Loop (Main Thread)

* Use `useRef` to target two `<canvas>` elements (one for Candles, one for Volume).
* Initialize a `requestAnimationFrame` (rAF) loop.
* **Reading Memory:** On every frame, use `Atomics.load` to read the cursor index from the `SharedArrayBuffer`. Iterate backward from the cursor to read the last 200 candles.
* **Drawing:** Clear the canvas (`ctx.clearRect`). Loop through the buffer data and use `ctx.fillRect` and `ctx.lineTo` to draw the green/red candlesticks and volume bars. Calculate the X-coordinates based on the candle's position relative to the cursor to create the illusion of the chart stepping right-to-left.

### 5. The Ticker (Throttled DOM)

* The Worker should maintain a small, separate circular buffer (or use infrequent `postMessage`) containing only the *last 50 raw trades*, updated no more than 20 times per second.
* **Rendering:** Use a 3rd `<canvas>` OR a pre-allocated pool of 50 `<div>` elements mapped to `useRef`. Update the text content directly via `ref.current.innerText` (bypassing React's Virtual DOM) to create the scrolling tape effect. Color the text green for buys (`type: 1`) and red for sells (`type: -1`).

**Deliverables:**
Provide the complete code for `DontCrashDashboard.tsx` and `dataWorker.js`. Include thorough comments explaining the `SharedArrayBuffer` alignment and the Canvas math.

