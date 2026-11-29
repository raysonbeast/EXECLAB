/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  ArrowDownRight, 
  ArrowUpRight, 
  DollarSign, 
  Percent, 
  ShieldCheck, 
  Sparkles, 
  TrendingDown, 
  TrendingUp, 
  Wallet, 
  Zap 
} from 'lucide-react';
import { ExecutionMetrics, OrderSide } from '../algo/types';

interface TCAMetricsBarProps {
  metrics: ExecutionMetrics;
  side: OrderSide;
  strategyName: string;
}

export const TCAMetricsBar: React.FC<TCAMetricsBarProps> = ({
  metrics,
  side,
  strategyName
}) => {
  const isPnlPositive = metrics.unrealizedPnlDollars >= 0;
  const isAlphaPositive = metrics.vwapAlphaBps >= 0;

  return (
    <div className="bg-[#0b0e17] border-b border-slate-800/80 px-4 py-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Card 1: Mark-to-Market P&L (PRIMARY P&L DISPLAY) */}
        <div className={`border rounded p-2.5 transition-all ${
          metrics.executedQuantity === 0 
            ? 'bg-slate-900/60 border-slate-800' 
            : isPnlPositive 
            ? 'bg-emerald-950/40 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/30' 
            : 'bg-rose-950/40 border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.15)] ring-1 ring-rose-500/30'
        }`}>
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="font-bold flex items-center gap-1 text-slate-300">
              <Wallet className="w-3.5 h-3.5 text-cyan-400" />
              MARK-TO-MARKET P&L
            </span>
            <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded ${
              metrics.executedQuantity === 0
                ? 'text-slate-500 bg-slate-800'
                : isPnlPositive 
                ? 'text-emerald-400 bg-emerald-900/80 border border-emerald-700/60' 
                : 'text-rose-400 bg-rose-900/80 border border-rose-700/60'
            }`}>
              {metrics.executedQuantity === 0 ? '0.00%' : `${isPnlPositive ? '+' : ''}${metrics.unrealizedPnlPct.toFixed(2)}%`}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className={`text-xl font-black font-mono-numbers tracking-tight ${
              metrics.executedQuantity === 0 
                ? 'text-slate-400' 
                : isPnlPositive 
                ? 'text-emerald-400' 
                : 'text-rose-400'
            }`}>
              {metrics.unrealizedPnlDollars >= 0 ? '+' : '-'}
              ${Math.abs(metrics.unrealizedPnlDollars).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 font-mono flex items-center justify-between">
            <span>POS VALUE:</span>
            <span className="text-slate-200 font-bold">
              ${(metrics.positionNotionalDollars).toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
        </div>

        {/* Card 2: Algorithm Execution Savings (Alpha P&L vs Market Dump) */}
        <div className="bg-slate-900/60 border border-slate-800 rounded p-2.5">
          <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
            <span className="font-semibold flex items-center gap-1 text-slate-300">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              ALGO COST SAVINGS
            </span>
            <span className="text-[10px] text-amber-400 font-mono">VS NAIVE DUMP</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold font-mono-numbers text-amber-300">
              +${Math.round(metrics.algoSavingsDollars).toLocaleString()}
            </span>
            <span className="text-xs font-mono text-slate-400">saved</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 font-mono truncate">
            Slippage reduction via slicing
          </div>
        </div>

        {/* Card 3: Executed Volume & Progress */}
        <div className="bg-slate-900/60 border border-slate-800 rounded p-2.5">
          <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
            <span>FILLED VOLUME</span>
            <span className="font-mono text-cyan-400">{metrics.progressPct.toFixed(1)}%</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold font-mono-numbers text-white">
              {metrics.executedQuantity.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 font-mono-numbers">
              / {metrics.totalQuantity.toLocaleString()}
            </span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2 overflow-hidden">
            <div 
              className="bg-gradient-to-r from-cyan-500 to-blue-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, metrics.progressPct)}%` }}
            />
          </div>
        </div>

        {/* Card 4: Avg Exec Price vs Current Tape */}
        <div className="bg-slate-900/60 border border-slate-800 rounded p-2.5">
          <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
            <span>AVG FILL vs TAPE</span>
            <span className="text-[10px] text-slate-400 font-mono">ARRIV: ${metrics.arrivalPrice.toFixed(2)}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold font-mono-numbers text-white">
              ${metrics.executedAvgPrice.toFixed(2)}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              CURR: ${metrics.currentPrice.toFixed(2)}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
            <span>SIDE:</span>
            <span className={side === 'BUY' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
              {side}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400 truncate">{strategyName}</span>
          </div>
        </div>

        {/* Card 5: VWAP Benchmark Alpha */}
        <div className="bg-slate-900/60 border border-slate-800 rounded p-2.5">
          <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
            <span>VWAP BENCHMARK BEAT</span>
            <TrendingUp className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className={`text-lg font-bold font-mono-numbers ${isAlphaPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isAlphaPositive ? `+${metrics.vwapAlphaBps.toFixed(1)}` : metrics.vwapAlphaBps.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-400">bps alpha</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 font-mono truncate">
            MKT VWAP: <span className="text-slate-200">${metrics.marketVwap.toFixed(2)}</span>
          </div>
        </div>

        {/* Card 6: Slippage & Execution Health */}
        <div className="bg-slate-900/60 border border-slate-800 rounded p-2.5">
          <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
            <span>SLIPPAGE & LATENCY</span>
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold font-mono-numbers text-cyan-300">
              {metrics.totalSlippageBps.toFixed(1)}
            </span>
            <span className="text-xs font-mono text-slate-400">bps ({metrics.fillCount} fills)</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 font-mono">
            LATENCY: <span className="text-slate-200">{metrics.avgFillLatencyMs.toFixed(1)} ms</span>
          </div>
        </div>
      </div>
    </div>
  );
};
