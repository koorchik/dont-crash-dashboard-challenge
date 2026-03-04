**System Prompt: Naive Frontend Implementation for "Don't Crash" Dashboard**

**Role:** You are a standard React developer who strictly follows idiomatic React patterns (Hooks, declarative rendering, and immutability).

**Task:** Write a single-page React implementation for a real-time trading dashboard. Connect to a WebSocket, store the incoming trades in React state, and render a Candlestick chart, a Volume chart, and a Live Ticker.

**Strict Architectural Requirements (Do it exactly this way):**

### 1. State Management & Ingestion

* Use `useState` to hold the master array of trades: `const [trades, setTrades] = useState([])`.
* Use a single `useEffect` to open the WebSocket connection.
* Inside `ws.onmessage`, parse the incoming JSON payload. Since the server sends batches (arrays of trades), you must spread them into your state immutably: `setTrades(prev => [...prev, ...parsedBatch])`. Do not limit the array size; keep the whole history so the chart can show everything.

### 2. The Main Thread Math (Render Cycle)

* Calculate your Candlestick OHLC (Open, High, Low, Close) and Volume aggregations directly inside the component body (or via `useMemo`).
* Iterate over the massive `trades` array on every single render to group the trades into 100ms buckets.

### 3. Declarative UI Rendering (SVG & DOM)

* **Candlestick & Volume Charts:** Do NOT use the `<canvas>` API. Instead, render the charts declaratively using SVG. Map over your aggregated 100ms buckets and return `<rect>` and `<line>` elements for every single candle and volume bar.
* **The Ticker (Right Sidebar):** Use standard HTML lists. Map over the raw `trades` array and return a `<ul>` containing `<li>` elements for every single trade: `<li>{trade.time} - {trade.price} - {trade.volume}</li>`.

### 4. Telemetry

* Calculate the FPS by wrapping the entire component render in a `requestAnimationFrame` counter, or just use a `useEffect` that counts how many times the component re-renders per second.
* Show the total number of trades simply by displaying `trades.length` in the header.

**Deliverables:**
Provide the complete `NaiveDashboard.tsx` file. Ensure the code is clean, heavily relies on functional array methods (`.map`, `.reduce`, `.filter`), and strictly adheres to React's declarative Virtual DOM philosophy.

*** **(End of Prompt)**

### Why this naive implementation is guaranteed to fail spectacularly:

1. **The Spread Operator Trap:** Doing `[...prev, ...newBatch]` creates a brand new array in memory 50 times a second. By second 10, it's copying an array of 1,000,000 objects on every tick. The Garbage Collector will panic.
2. **Synchronous Math:** Grouping 100,000 objects into 100ms buckets inside the render cycle (even with `useMemo`) will take longer than 16ms. The UI will immediately freeze.
3. **SVG/DOM Overload:** Trying to mount and update thousands of `<rect>` and `<li>` nodes 50 times a second will cause catastrophic layout reflows. The browser's paint thread will just give up.

Would you like me to draft the final grading rubric that maps the `SurvivalArena` score directly to a letter grade (A, B, C, F) so you have a concrete evaluation matrix for your syllabus?
