# Don't Crash — Backend WebSocket Server

A high-performance Node.js WebSocket server that streams massive amounts of binary trade data to connected clients at escalating rates. Built as the backend for the "Don't Crash" HFT dashboard stress-test.

## Overview

The server simulates a high-frequency trading data feed. Each connected client receives a continuous stream of binary-encoded trade messages, starting at **100 trades/sec** and linearly ramping to **100,000 trades/sec** over 120 seconds. The goal: see if the frontend can keep up without crashing.

```
Trades/sec
100,000 ┤                                          ┌──────────
        │                                     ┌────┘
        │                                ┌────┘
        │                           ┌────┘
        │                      ┌────┘
        │                 ┌────┘
        │            ┌────┘
        │       ┌────┘
        │  ┌────┘
    100 ┤──┘
        └──────────────────────────────────────────────────── Time (s)
        0          30         60         90        120
```

## Quick Start

```bash
npm install
npm start
# => WebSocket server listening on ws://localhost:8080
```

Connect a test client:

```bash
npx wscat -c ws://localhost:8080
# Binary frames will start arriving immediately
```

## Architecture

### Single-File Design

The entire server is contained in `server.js` (~110 lines). No frameworks, no abstractions — just a WebSocket server, a game loop, and binary buffers.

### Key Constants

| Constant          | Value     | Description                                      |
|-------------------|-----------|--------------------------------------------------|
| `PORT`            | `8080`    | WebSocket listen port                            |
| `TICK_RATE`       | `50`      | Ticks per second (20ms interval)                 |
| `START_RATE`      | `100`     | Initial trades per second per client              |
| `MAX_RATE`        | `100,000` | Maximum trades per second per client              |
| `RAMP_UP_DURATION`| `120`     | Seconds to ramp from START to MAX                |
| `TRADE_SIZE`      | `16`      | Bytes per trade message                          |

### Rate Ramp-Up Formula

Each client has an independent timer starting from when they connect:

```
elapsed = (now - client.startTime) / 1000
rate = min(MAX_RATE, START_RATE + elapsed * (MAX_RATE - START_RATE) / RAMP_UP_DURATION)
tradesThisTick = floor(rate / TICK_RATE)
```

At peak rate (100k trades/sec at 50 ticks/sec), each tick sends **2,000 trades = 32 KB** per client.

## Binary Protocol

Each trade is a **16-byte** little-endian binary struct. No JSON. No framing overhead.

```
Offset  Size  Type       Field          Description
──────  ────  ─────────  ─────────────  ──────────────────────────────
0       8     Float64LE  timestamp      Date.now() (ms since epoch)
8       4     Float32LE  price          Random ~44,000–46,000
12      4     Float32LE  signedVolume   0.01–5.0; negative = sell
──────  ────
Total: 16 bytes per trade
```

### Decoding Example (JavaScript Client)

```javascript
const TRADE_SIZE = 16;
const view = new DataView(buffer);

for (let offset = 0; offset < buffer.byteLength; offset += TRADE_SIZE) {
  const timestamp    = view.getFloat64(offset, true);     // little-endian
  const price        = view.getFloat32(offset + 8, true);
  const signedVolume = view.getFloat32(offset + 12, true);

  const side   = signedVolume > 0 ? 'buy' : 'sell';
  const volume = Math.abs(signedVolume);
}
```

### Why 16 Bytes?

The original TASK.md spec used 32 bytes (separate Float64 fields for volume and side). We compact this to 16 bytes by:
- Using `Float32LE` for price (sufficient precision for display values around ~45,000)
- Encoding buy/sell as the sign of volume (positive = buy, negative = sell)
- This halves bandwidth and buffer allocation costs at peak load

## Server Internals

### Global Game Loop

A single `setInterval` (20ms) iterates all connected clients. Per client:

1. Skip if socket is not in OPEN state
2. Compute current trades/sec from elapsed time
3. Allocate a single `Buffer.allocUnsafe(tradesThisTick * 16)`
4. Fill with random trade data in a tight for-loop
5. Send as a single binary WebSocket frame

There are **no per-client timers** — all work happens in one loop to minimize timer overhead.

### Heartbeat

A 30-second ping/pong cycle detects dead connections:

1. Server sends `ping` and sets `isAlive = false`
2. Client's WebSocket implementation auto-replies with `pong`
3. On `pong`, server sets `isAlive = true`
4. If `isAlive` is still `false` on the next heartbeat cycle, the connection is terminated

### Connection Lifecycle

```
Client connects
  → UUID assigned, added to activeClients Map
  → Game loop starts sending binary data immediately
  → Rate ramps linearly: 100 → 100,000 trades/sec over 120s
  → After 120s: holds steady at 100,000 trades/sec
  → Heartbeat monitors liveness every 30s
Client disconnects (or is terminated)
  → Idempotent cleanup removes from Map
  → Console logs survival time and max rate achieved
```

### Console Output

```
WebSocket server listening on ws://localhost:8080
[a1b2c3d4-...] connected (1 active)
[a1b2c3d4-...] disconnected — code=1000 survived=45.2s maxRate=37625 trades/s (0 active)
```

## Performance Notes

- **`perMessageDeflate: false`** — zlib compression at this data volume will block the event loop and crash the server. Always disabled.
- **`Buffer.allocUnsafe`** — skips zero-fill for speed. Every byte is overwritten in the for-loop, so this is safe.
- **Single `Date.now()` per tick** — called once and reused across all trades in a tick for consistency and to avoid repeated syscalls.
- **No JSON for trade data** — binary encoding is ~10x smaller and avoids serialization/parsing overhead.

## Data Volume Reference

| Time (s) | Trades/sec | Trades/tick | Bytes/tick | MB/sec (approx) |
|-----------|------------|-------------|------------|------------------|
| 0         | 100        | 2           | 32 B       | 0.002            |
| 30        | 25,075     | 501         | ~8 KB      | 0.4              |
| 60        | 50,050     | 1,001       | ~16 KB     | 0.8              |
| 90        | 75,025     | 1,500       | ~24 KB     | 1.2              |
| 120+      | 100,000    | 2,000       | 32 KB      | 1.6              |

## Configuration

All constants are defined at the top of `server.js`. To customize:

```javascript
const PORT = 8080;            // Change listen port
const TICK_RATE = 50;         // Higher = smoother, more CPU
const START_RATE = 100;       // Starting trades/sec
const MAX_RATE = 100_000;     // Peak trades/sec
const RAMP_UP_DURATION = 120; // Seconds to reach peak
```

## Requirements

- **Node.js** >= 16 (uses `crypto.randomUUID()`)
- **npm** (for installing dependencies)

## License

Part of the "Don't Crash" dashboard stress-test suite.
