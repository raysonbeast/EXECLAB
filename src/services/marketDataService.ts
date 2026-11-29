/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SYMBOLS_DIRECTORY, DirectorySymbol } from '../data/symbolsDirectory';
import { TradableAsset } from '../algo/types';

export interface LiveMarketQuote {
  symbol: string;
  price: number;
  prevClose: number;
  dayHigh: number;
  dayLow: number;
  volume: number;
  timestamp: number;
  name: string;
  source: string;
  changeDollars: number;
  changePct: number;
}

export async function fetchLiveQuoteFromApi(symbol: string): Promise<LiveMarketQuote | null> {
  const cleanSymbol = symbol.trim().toUpperCase();

  try {
    const res = await fetch(`/api/quote?symbol=${encodeURIComponent(cleanSymbol)}`);
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.price === 'number' && data.price > 0) {
        const changeDollars = data.price - (data.prevClose || data.price);
        const changePct = data.prevClose ? (changeDollars / data.prevClose) * 100 : 0;

        return {
          symbol: cleanSymbol,
          price: data.price,
          prevClose: data.prevClose || data.price,
          dayHigh: data.dayHigh || data.price,
          dayLow: data.dayLow || data.price,
          volume: data.volume || 10000000,
          timestamp: data.timestamp || Date.now(),
          name: data.name || cleanSymbol,
          source: data.source || 'Live Tape',
          changeDollars: Number(changeDollars.toFixed(2)),
          changePct: Number(changePct.toFixed(2))
        };
      }
    }
  } catch (err) {
    console.warn(`[MarketDataService] Backend quote fetch failed for ${cleanSymbol}:`, err);
  }

  // Fallback to directory data if available
  const matched = SYMBOLS_DIRECTORY.find(s => s.symbol.toUpperCase() === cleanSymbol);
  if (matched) {
    return {
      symbol: matched.symbol,
      price: matched.defaultPrice,
      prevClose: matched.defaultPrice,
      dayHigh: Number((matched.defaultPrice * 1.015).toFixed(2)),
      dayLow: Number((matched.defaultPrice * 0.985).toFixed(2)),
      volume: matched.avgDailyVolume,
      timestamp: Date.now(),
      name: matched.name,
      source: 'Directory Reference Data',
      changeDollars: 0,
      changePct: 0
    };
  }

  return null;
}

export function searchDirectorySymbols(query: string): DirectorySymbol[] {
  const q = query.trim().toUpperCase();
  if (!q) return SYMBOLS_DIRECTORY.slice(0, 20);

  return SYMBOLS_DIRECTORY.filter(s => 
    s.symbol.toUpperCase().includes(q) ||
    s.name.toUpperCase().includes(q) ||
    s.sector.toUpperCase().includes(q)
  );
}

export function convertDirectoryToTradableAsset(item: DirectorySymbol, livePrice?: number): TradableAsset {
  return {
    symbol: item.symbol,
    name: item.name,
    assetClass: item.assetClass,
    currentPrice: livePrice && livePrice > 0 ? livePrice : item.defaultPrice,
    tickSize: item.assetClass === 'CRYPTO' ? 0.10 : 0.01,
    avgDailyVolume: item.avgDailyVolume,
    intradayVolatility: item.intradayVolatility,
    spreadBps: item.spreadBps
  };
}
