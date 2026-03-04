import { useEffect, useRef, useState } from 'react';
import { TICKER_MAX_VISIBLE } from '../types';
import type { TickerTrade } from '../types';
import { TradeStreamClient } from '../api/TradeStreamClient';

export function useTradeStream(wsEndpoint: string) {
  const controlViewRef = useRef<Int32Array | null>(null);
  const dataViewRef = useRef<Float64Array | null>(null);
  const tickerTradesRef = useRef<TickerTrade[]>([]);
  const statsRef = useRef({ tradesPerSec: 0, totalTrades: 0, wsStatus: 'connecting' });

  const [workerReady, setWorkerReady] = useState(false);

  useEffect(() => {
    const client = new TradeStreamClient(wsEndpoint, {
      onReady: () => setWorkerReady(true),
      onTicker: (trade) => {
        const list = tickerTradesRef.current;
        if (list.length >= TICKER_MAX_VISIBLE) {
          list.pop();
        }
        list.unshift(trade);
      },
      onStats: (stats) => {
        statsRef.current = stats;
      },
    });

    controlViewRef.current = client.controlView;
    dataViewRef.current = client.dataView;

    return () => {
      client.destroy();
    };
  }, [wsEndpoint]);

  return { controlViewRef, dataViewRef, tickerTradesRef, statsRef, workerReady };
}
