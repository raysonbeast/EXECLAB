/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Download, FileSpreadsheet, Filter, ListOrdered } from 'lucide-react';
import { OrderSide, OrderSlice } from '../algo/types';

interface LiveTradeBlotterProps {
  slices: OrderSlice[];
  side: OrderSide;
  symbol: string;
  strategy: string;
  currentPrice: number;
}

export const LiveTradeBlotter: React.FC<LiveTradeBlotterProps> = ({
  slices,
  side,
  symbol,
  strategy,
  currentPrice
}) => {
  const [filter, setFilter] = useState<'ALL' | 'FILLED' | 'PENDING' | 'CANCELED'>('ALL');

  const filteredSlices = slices.map(s => {
    if (s.status === 'FILLED' && s.executedPrice > 0) {
      const pnlDiff = side === 'BUY' ? currentPrice - s.executedPrice : s.executedPrice - currentPrice;
      const pnlDollars = pnlDiff * s.filledQuantity;
      const pnlPct = (pnlDiff / s.executedPrice) * 100;
      return { ...s, currentPnlDollars: pnlDollars, currentPnlPct: pnlPct };
    }
    return s;
  }).filter((s) => {
    if (filter === 'ALL') return true;
    if (filter === 'FILLED') return s.status === 'FILLED';
    if (filter === 'PENDING') return s.status === 'PENDING' || s.status === 'EXECUTING';
    if (filter === 'CANCELED') return s.status === 'CANCELED' || s.status === 'SKIPPED';
    return true;
  });

  const exportCSV = () => {
    if (slices.length === 0) return;
    const headers = ['SliceID', 'Index', 'Timestamp', 'Symbol', 'Side', 'Status', 'Venue', 'Quantity', 'FilledQty', 'TargetPrice', 'ExecutedPrice', 'SlippageBps', 'MarketImpactBps', 'SlicePnlDollars'];
    const rows = slices.map(s => {
      const pnlDiff = s.executedPrice ? (side === 'BUY' ? currentPrice - s.executedPrice : s.executedPrice - currentPrice) : 0;
      const pnlDollars = pnlDiff * s.filledQuantity;
      return [
        s.id,
        s.sliceIndex,
        s.timestamp,
        symbol,
        side,
        s.status,
        s.venue,
        s.quantity,
        s.filledQuantity,
        s.targetPrice.toFixed(2),
        s.executedPrice ? s.executedPrice.toFixed(2) : '',
        s.slippageBps.toFixed(2),
        s.marketImpactBps.toFixed(2),
        pnlDollars.toFixed(2)
      ];
    });

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `TCA_Blotter_${symbol}_${strategy}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-3 text-xs flex flex-col h-full">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 mb-2 border-b border-slate-800 gap-2">
        <div className="flex items-center gap-2">
          <ListOrdered className="w-4 h-4 text-cyan-400" />
          <h3 className="font-bold text-white text-xs tracking-wide">
            EXECUTION ORDER BLOTTER
          </h3>
          <span className="text-[11px] text-slate-400 font-mono">
            ({filteredSlices.length} of {slices.length} slices)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Segmented Filter */}
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded p-0.5 text-[10px] font-mono">
            {(['ALL', 'FILLED', 'PENDING', 'CANCELED'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFilter(mode)}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  filter === mode
                    ? 'bg-slate-700 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Export CSV button */}
          <button
            onClick={exportCSV}
            disabled={slices.length === 0}
            className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-900 border border-slate-700 hover:border-slate-600 text-slate-200 hover:text-white rounded cursor-pointer disabled:opacity-40 transition-colors"
            title="Download TCA Execution Report as CSV"
          >
            <Download className="w-3 h-3 text-cyan-400" />
            Export TCA
          </button>
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto flex-1 max-h-72">
        <table className="w-full text-left border-collapse font-mono text-[11px]">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase font-semibold">
              <th className="py-1.5 px-2">#</th>
              <th className="py-1.5 px-2">TIME</th>
              <th className="py-1.5 px-2">VENUE</th>
              <th className="py-1.5 px-2">STATUS</th>
              <th className="py-1.5 px-2 text-right">QUANTITY</th>
              <th className="py-1.5 px-2 text-right">TARGET $</th>
              <th className="py-1.5 px-2 text-right">EXEC $</th>
              <th className="py-1.5 px-2 text-right">SLIPPAGE</th>
              <th className="py-1.5 px-2 text-right">SLICE P&L</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/40">
            {filteredSlices.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-400">
                  No order slices matching active filter.
                </td>
              </tr>
            ) : (
              filteredSlices.map((slice) => {
                const isBuy = side === 'BUY';
                const slippageColor = slice.slippageBps <= 4 
                  ? 'text-emerald-400' 
                  : slice.slippageBps <= 10 
                  ? 'text-amber-400' 
                  : 'text-rose-400';

                const hasPnl = slice.status === 'FILLED' && slice.currentPnlDollars !== undefined;
                const isSliceProfitable = (slice.currentPnlDollars || 0) >= 0;

                return (
                  <tr key={slice.id} className="hover:bg-slate-900/60 transition-colors">
                    <td className="py-1.5 px-2 text-slate-400 font-bold">
                      {slice.sliceIndex}
                    </td>
                    <td className="py-1.5 px-2 text-slate-400 text-[10px]">
                      {slice.timestamp}
                    </td>
                    <td className="py-1.5 px-2 text-slate-300">
                      <span className="text-[10px] text-slate-400 bg-slate-900 px-1 py-0.5 rounded border border-slate-800">
                        {slice.venue.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-1.5 px-2">
                      {slice.status === 'FILLED' && (
                        <span className="text-emerald-400 font-bold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          FILLED
                        </span>
                      )}
                      {slice.status === 'EXECUTING' && (
                        <span className="text-cyan-400 font-bold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                          ROUTING
                        </span>
                      )}
                      {slice.status === 'PENDING' && (
                        <span className="text-slate-400">QUEUED</span>
                      )}
                      {slice.status === 'CANCELED' && (
                        <span className="text-rose-400 font-bold">CANCELED</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono-numbers text-white font-semibold">
                      {slice.filledQuantity > 0 
                        ? slice.filledQuantity.toLocaleString() 
                        : slice.quantity.toLocaleString()}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono-numbers text-slate-400">
                      ${slice.targetPrice.toFixed(2)}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono-numbers font-bold text-slate-200">
                      {slice.executedPrice > 0 ? `$${slice.executedPrice.toFixed(2)}` : '—'}
                    </td>
                    <td className={`py-1.5 px-2 text-right font-mono-numbers ${slippageColor}`}>
                      {slice.executedPrice > 0 ? `+${slice.slippageBps.toFixed(1)} bps` : '—'}
                    </td>
                    <td className={`py-1.5 px-2 text-right font-mono-numbers font-bold ${
                      !hasPnl 
                        ? 'text-slate-500' 
                        : isSliceProfitable 
                        ? 'text-emerald-400' 
                        : 'text-rose-400'
                    }`}>
                      {hasPnl ? (
                        <span>
                          {isSliceProfitable ? '+' : ''}${Math.round(slice.currentPnlDollars!).toLocaleString()}
                          <span className="text-[10px] ml-1 font-normal opacity-75">
                            ({isSliceProfitable ? '+' : ''}{slice.currentPnlPct?.toFixed(1)}%)
                          </span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
