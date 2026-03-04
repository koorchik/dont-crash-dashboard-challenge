import {
  CONTROL_BYTES,
  DATA_BYTES,
} from '../types';
import type { TickerTrade, WorkerOutMessage, WorkerInitMessage } from '../types';

export interface TradeStreamCallbacks {
  onReady: () => void;
  onTicker: (trade: TickerTrade) => void;
  onStats: (stats: { tradesPerSec: number; totalTrades: number; wsStatus: string }) => void;
}

export class TradeStreamClient {
  readonly controlView: Int32Array;
  readonly dataView: Float64Array;

  private worker: Worker;

  constructor(wsEndpoint: string, callbacks: TradeStreamCallbacks) {
    const controlSAB = new SharedArrayBuffer(CONTROL_BYTES);
    const dataSAB = new SharedArrayBuffer(DATA_BYTES);
    this.controlView = new Int32Array(controlSAB);
    this.dataView = new Float64Array(dataSAB);

    this.worker = new Worker(new URL('../dataWorker.ts', import.meta.url), { type: 'module' });

    this.worker.onmessage = (e: MessageEvent<WorkerOutMessage>) => {
      const msg = e.data;
      if (msg.type === 'ready') {
        callbacks.onReady();
      } else if (msg.type === 'ticker') {
        callbacks.onTicker(msg.trade);
      } else if (msg.type === 'stats') {
        callbacks.onStats({
          tradesPerSec: msg.tradesPerSec,
          totalTrades: msg.totalTrades,
          wsStatus: msg.wsStatus,
        });
      }
    };

    const initMsg: WorkerInitMessage = { type: 'init', wsEndpoint, controlSAB, dataSAB };
    this.worker.postMessage(initMsg);
  }

  destroy(): void {
    this.worker.terminate();
  }
}
