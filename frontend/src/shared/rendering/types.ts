export interface Candle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface PriceRange {
  priceMin: number;
  priceMax: number;
  finalRange: number;
}

export interface CandleFrameData {
  candles: Candle[];
  scrollOffset: number;
  priceRange: PriceRange;
}
