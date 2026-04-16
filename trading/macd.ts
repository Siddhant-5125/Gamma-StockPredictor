import { getEMA } from './ema20';

export function getMacd(prices: number[]): number[] {
  const ema12 = getEMA(prices, 12);
  const ema26 = getEMA(prices, 26);
  
  const startIndex = Math.max(0, ema26.length - ema12.length);
  return ema12.slice(startIndex).map((val, i) => val - (ema26[startIndex + i] ?? 0));
}