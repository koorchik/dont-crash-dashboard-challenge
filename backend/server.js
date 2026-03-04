const crypto = require('crypto');
const { WebSocketServer } = require('ws');

// --- Constants ---
const PORT = 8080;
const TICK_RATE = 50; // 20ms interval
const START_RATE = 100; // trades/sec
const MAX_RATE = 10_000_000; // trades/sec
const RAMP_UP_DURATION = 60; // seconds
const RATE_INCREASE = (MAX_RATE - START_RATE) / RAMP_UP_DURATION;
const HEARTBEAT_INTERVAL = 30_000; // 30s
const TRADE_SIZE = 16; // bytes per trade

// --- WebSocket Server ---
const wss = new WebSocketServer({ port: PORT, perMessageDeflate: false });
const activeClients = new Map();

// --- Price random walk (shared across all clients) ---
let currentPrice = 45000;

console.log(`WebSocket server listening on ws://localhost:${PORT}`);

// --- Connection Handler ---
wss.on('connection', (ws) => {
  const clientId = crypto.randomUUID();
  const client = {
    ws,
    startTime: Date.now(),
    isAlive: true,
    maxTradesPerSecond: 0,
  };
  activeClients.set(clientId, client);

  console.log(`[${clientId}] connected (${activeClients.size} active)`);

  ws.on('pong', () => {
    client.isAlive = true;
  });

  ws.on('close', (code, reason) => {
    cleanupClient(clientId, client, code, reason);
  });

  ws.on('error', (err) => {
    console.error(`[${clientId}] error: ${err.message}`);
    cleanupClient(clientId, client, 1006, 'error');
  });
});

// --- Cleanup ---
function cleanupClient(clientId, client, code, reason) {
  if (!activeClients.has(clientId)) return; // idempotency guard
  activeClients.delete(clientId);

  const survivalTime = ((Date.now() - client.startTime) / 1000).toFixed(1);
  console.log(
    `[${clientId}] disconnected — code=${code} survived=${survivalTime}s maxRate=${client.maxTradesPerSecond} trades/s (${activeClients.size} active)`
  );
}

// --- Global Game Loop (20ms tick) ---
setInterval(() => {
  const now = Date.now();

  for (const [clientId, client] of activeClients) {
    const { ws } = client;
    if (ws.readyState !== 1) continue; // not OPEN

    const elapsed = (now - client.startTime) / 1000;
    const tradesPerSecond = Math.min(MAX_RATE, START_RATE + elapsed * RATE_INCREASE);
    const tradesForThisTick = Math.floor(tradesPerSecond / TICK_RATE);

    if (tradesPerSecond > client.maxTradesPerSecond) {
      client.maxTradesPerSecond = Math.round(tradesPerSecond);
    }

    if (tradesForThisTick <= 0) continue;

    const buffer = Buffer.allocUnsafe(tradesForThisTick * TRADE_SIZE);

    for (let i = 0; i < tradesForThisTick; i++) {
      const offset = i * TRADE_SIZE;

      // Timestamp — Float64LE (8 bytes)
      buffer.writeDoubleLE(now, offset);

      // Price — Float32LE (4 bytes), random walk around ~45000
      currentPrice += (Math.random() - 0.5) * 2;
      // Mean-revert gently to prevent drift
      currentPrice += (45000 - currentPrice) * 0.0001;
      buffer.writeFloatLE(currentPrice, offset + 8);

      // Signed Volume — Float32LE (4 bytes), positive=buy, negative=sell
      const volume = 0.01 + Math.random() * 5;
      const signedVolume = Math.random() < 0.5 ? -volume : volume;
      buffer.writeFloatLE(signedVolume, offset + 12);
    }

    ws.send(buffer, { binary: true });
  }
}, 1000 / TICK_RATE);

// --- Heartbeat (30s ping/pong) ---
setInterval(() => {
  for (const [clientId, client] of activeClients) {
    if (!client.isAlive) {
      console.log(`[${clientId}] heartbeat timeout, terminating`);
      client.ws.terminate();
      cleanupClient(clientId, client, 1006, 'heartbeat timeout');
      continue;
    }
    client.isAlive = false;
    client.ws.ping();
  }
}, HEARTBEAT_INTERVAL);
