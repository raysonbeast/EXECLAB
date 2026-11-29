/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Layers, ShieldCheck } from 'lucide-react';
import { OrderBook, OrderSide } from '../algo/types';

interface Level2OrderBookProps {
  orderBook: OrderBook;
  lastFillPrice?: number;
  lastFillSide?: OrderSide;
  lastFillQty?: number;
}

export const Level2OrderBook: React.FC<Level2OrderBookProps> = ({
  orderBook,
  lastFillPrice,
  lastFillSide,
  lastFillQty
}) => {
  const maxBidCum = orderBook.bids.length > 0 ? orderBook.bids[orderBook.bids.length - 1].cumSize : 1;
  const maxAskCum = orderBook.asks.length > 0 ? orderBook.asks[orderBook.asks.length - 1].cumSize : 1;
  const maxCum = Math.max(maxBidCum, maxAskCum, 1);

  return (
    <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-3 flex flex-col h-full text-xs">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
        <div className="flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-cyan-400" />
          <h3 className="font-bold text-white tracking-wide text-xs">LEVEL-2 MARKET DEPTH</h3>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono">
          <span className="text-slate-400">SPREAD:</span>
          <span className="text-amber-400 font-bold">${orderBook.spreadDollars.toFixed(2)}</span>
          <span className="text-slate-400">({orderBook.spreadBps.toFixed(1)} bps)</span>
        </div>
      </div>

      {/* Micro-price & Mid-price Banner */}
      <div className="grid grid-cols-2 gap-2 my-2 p-2 bg-slate-900/80 rounded border border-slate-800/80 text-[11px] font-mono">
        <div>
          <span className="text-slate-400 block text-[10px]">MID PRICE</span>
          <span className="text-white font-bold text-sm">${orderBook.midPrice.toFixed(2)}</span>
        </div>
        <div>
          <span className="text-slate-400 block text-[10px]">MICRO PRICE (WEIGHTED)</span>
          <span className="text-cyan-300 font-bold text-sm">${orderBook.microPrice.toFixed(2)}</span>
        </div>
      </div>

      {/* Order Book Table Header */}
      <div className="grid grid-cols-3 text-[10px] text-slate-400 uppercase font-semibold py-1 px-1 border-b border-slate-800/60 font-mono">
        <span>PRICE ($)</span>
        <span className="text-right">SIZE (SHARES)</span>
        <span className="text-right">CUM DEPTH</span>
      </div>

      {/* Asks (Sells) - Inverted: Highest ask top down to Best ask */}
      <div className="flex flex-col justify-end gap-0.5 overflow-hidden py-1">
        {[...orderBook.asks].reverse().map((ask, idx) => {
          const depthPct = Math.min(100, (ask.cumSize / maxCum) * 100);
          const isAtBest = idx === orderBook.asks.length - 1;
          const isJustFilled = lastFillSide === 'BUY' && lastFillPrice === ask.price;

          return (
            <div
              key={`ask-${ask.price}-${idx}`}
              className={`relative grid grid-cols-3 items-center py-0.5 px-1 font-mono text-[11px] rounded transition-colors ${
                isJustFilled ? 'bg-rose-500/30 ring-1 ring-rose-400' : 'hover:bg-slate-800/40'
              }`}
            >
              {/* Depth bar visual */}
              <div
                className="absolute right-0 top-0 bottom-0 bg-rose-500/10 pointer-events-none rounded-sm transition-all"
                style={{ width: `${depthPct}%` }}
              />
              <span className={`font-semibold z-10 ${isAtBest ? 'text-rose-400 font-bold' : 'text-rose-300/80'}`}>
                {ask.price.toFixed(2)}
              </span>
              <span className="text-right text-slate-300 z-10 font-mono-numbers">
                {ask.size.toLocaleString()}
              </span>
              <span className="text-right text-slate-400 z-10 font-mono-numbers text-[10px]">
                {ask.cumSize.toLocaleString()}
              </span>
            </div>
          );
        })}
      </div>

      {/* Spread Divider */}
      <div className="flex items-center justify-between py-1 px-2 my-0.5 bg-slate-900 border-y border-slate-800 text-[11px] font-mono">
        <span className="text-slate-400">INSIDE MARKET</span>
        <div className="flex items-center gap-1.5 text-slate-300">
          <span className="text-emerald-400 font-bold">${orderBook.bids[0]?.price.toFixed(2) || '—'}</span>
          <span className="text-slate-500">↔</span>
          <span className="text-rose-400 font-bold">${orderBook.asks[0]?.price.toFixed(2) || '—'}</span>
        </div>
      </div>

      {/* Bids (Buys) - Best bid top down to lowest bid */}
      <div className="flex flex-col gap-0.5 overflow-hidden py-1">
        {orderBook.bids.map((bid, idx) => {
          const depthPct = Math.min(100, (bid.cumSize / maxCum) * 100);
          const isAtBest = idx === 0;
          const isJustFilled = lastFillSide === 'SELL' && lastFillPrice === bid.price;

          return (
            <div
              key={`bid-${bid.price}-${idx}`}
              className={`relative grid grid-cols-3 items-center py-0.5 px-1 font-mono text-[11px] rounded transition-colors ${
                isJustFilled ? 'bg-emerald-500/30 ring-1 ring-emerald-400' : 'hover:bg-slate-800/40'
              }`}
            >
              {/* Depth bar visual */}
              <div
                className="absolute right-0 top-0 bottom-0 bg-emerald-500/10 pointer-events-none rounded-sm transition-all"
                style={{ width: `${depthPct}%` }}
              />
              <span className={`font-semibold z-10 ${isAtBest ? 'text-emerald-400 font-bold' : 'text-emerald-300/80'}`}>
                {bid.price.toFixed(2)}
              </span>
              <span className="text-right text-slate-300 z-10 font-mono-numbers">
                {bid.size.toLocaleString()}
              </span>
              <span className="text-right text-slate-400 z-10 font-mono-numbers text-[10px]">
                {bid.cumSize.toLocaleString()}
              </span>
            </div>
          );
        })}
      </div>

      {/* Recent Slice Fill Notification */}
      {lastFillQty && lastFillQty > 0 && (
        <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono text-cyan-300 bg-cyan-950/40 p-1.5 rounded border border-cyan-800/40">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
            MATCHED SLICE:
          </span>
          <span>
            {lastFillQty.toLocaleString()} shs @ ${lastFillPrice?.toFixed(2)}
          </span>
        </div>
      )}
    </div>
  );
};
