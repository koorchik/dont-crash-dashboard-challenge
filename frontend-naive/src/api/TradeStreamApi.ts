import type { Trade } from '../types'

const TRADE_SIZE = 16 // bytes per trade struct

function decodeTrades(buffer: ArrayBuffer): Trade[] {
  const view = new DataView(buffer)
  const count = buffer.byteLength / TRADE_SIZE
  const trades: Trade[] = []

  for (let i = 0; i < count; i++) {
    const offset = i * TRADE_SIZE
    const timestamp = view.getFloat64(offset, true)
    const price = view.getFloat32(offset + 8, true)
    const signedVolume = view.getFloat32(offset + 12, true)

    trades.push({
      timestamp,
      price,
      volume: Math.abs(signedVolume),
      side: signedVolume >= 0 ? 'buy' : 'sell',
    })
  }

  return trades
}

export default class TradeStreamApi {
  private ws: WebSocket | null = null
  private endpoint: string

  constructor(endpoint: string) {
    this.endpoint = endpoint
  }

  connect(onTrades: (trades: Trade[]) => void) {
    this.ws = new WebSocket(this.endpoint)
    this.ws.binaryType = 'arraybuffer'
    this.ws.onmessage = (e) => onTrades(decodeTrades(e.data as ArrayBuffer))
    this.ws.onerror = (err) => console.error('WebSocket error:', err)
  }

  disconnect() {
    this.ws?.close()
  }
}
