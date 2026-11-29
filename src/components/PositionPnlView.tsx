/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  ArrowDownRight, 
  ArrowUpRight, 
  BarChart3, 
  CheckCircle, 
  Coins, 
  DollarSign, 
  History, 
  Layers, 
  Percent, 
  PieChart, 
  RefreshCcw, 
  RotateCcw, 
  ShieldCheck, 
  Sparkles, 
  TrendingDown, 
  TrendingUp, 
  Wallet 
} from 'lucide-react';
import { ExecutionMetrics, OrderSide, OrderSlice } from '../algo/types';
import { PaperAccount, PortfolioSummary, calculatePortfolioSummary } from '../algo/paperAccount';

interface PositionPnlViewProps {
  metrics: ExecutionMetrics;
  slices: OrderSlice[];
  side: OrderSide;
  symbol: string;
  strategy: string;
  paperAccount: PaperAccount;
  onResetAccount: (newFunding: number) => void;
  onSelectPositionSymbol?: (symbol: string) => void;
}

export const PositionPnlView: React.FC<PositionPnlViewProps> = ({
  metrics,
  slices,
  side,
  symbol,
  strategy,
  paperAccount,
  onResetAccount,
  onSelectPositionSymbol
}) => {
  const [stressShockPct, setStressShockPct] = useState<number>(0);
  const [showFundingModal, setShowFundingModal] = useState<boolean>(false);
  const [customFundingInput, setCustomFundingInput] = useState<string>('1000000');

  const summary = calculatePortfolioSummary(paperAccount);
  const isTotalNetPositive = summary.totalNetPnl >= 0;
  const isUnrealizedPositive = summary.unrealizedPnl >= 0;
  const isRealizedPositive = summary.realizedPnl >= 0;

  const positionsList = Object.values(paperAccount.positions);

  // Stressed Equity Calculation
  const stressedPositionsValue = positionsList.reduce((sum, pos) => {
    const shockPrice = pos.currentPrice * (1 + stressShockPct / 100);
    return sum + pos.quantity * shockPrice;
  }, 0);
  const stressedTotalEquity = summary.cashBalance + stressedPositionsValue;
  const stressedNetPnl = stressedTotalEquity - summary.initialCash;
  const stressedReturnPct = summary.initialCash > 0 ? (stressedNetPnl / summary.initialCash) * 100 : 0;

  const handleApplyFunding = (amount: number) => {
    onResetAccount(amount);
    setShowFundingModal(false);
  };

  return (
    <div className="p-4 flex flex-col gap-4 text-xs max-w-6xl mx-auto">
      {/* Paper Trading Account Hero Banner */}
      <div className={`border rounded-xl p-5 transition-all ${
        isTotalNetPositive 
          ? 'bg-gradient-to-br from-emerald-950/40 via-[#0b0e17] to-[#090c13] border-emerald-500/50 shadow-[0_0_25px_rgba(16,185,129,0.12)]' 
          : 'bg-gradient-to-br from-rose-950/40 via-[#0b0e17] to-[#090c13] border-rose-500/50 shadow-[0_0_25px_rgba(244,63,94,0.12)]'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
              <h2 className="text-base font-bold text-white tracking-wide">
                PERSISTENT INSTITUTIONAL PAPER TRADING ACCOUNT
              </h2>
              <span className="text-[10px] text-cyan-300 font-mono bg-cyan-950 px-2 py-0.5 rounded border border-cyan-800">
                ACTIVE PORTFOLIO
              </span>
            </div>
            <p className="text-slate-400 text-xs">
              Every trade and order slice executed permanently updates your Cash Balance, Positions, and Realized P&L. Account data persists across page sessions.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowFundingModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
              Fund / Reset Capital
            </button>

            <div className="text-right pl-3 border-l border-slate-800">
              <span className="text-slate-400 text-[11px] block font-mono">TOTAL ACCOUNT EQUITY</span>
              <div className="flex items-baseline justify-end gap-2">
                <span className="text-3xl font-black font-mono-numbers tracking-tight text-white">
                  ${summary.totalEquity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className={`text-xs font-bold font-mono px-2 py-0.5 rounded ${
                  isTotalNetPositive 
                    ? 'text-emerald-300 bg-emerald-900/60 border border-emerald-700/60' 
                    : 'text-rose-300 bg-rose-900/60 border border-rose-700/60'
                }`}>
                  {isTotalNetPositive ? '+' : ''}{summary.totalReturnPct.toFixed(2)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Account Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
          <div className="bg-slate-900/70 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[11px] block font-mono">AVAILABLE CASH BALANCE</span>
            <span className="text-white font-bold font-mono-numbers text-lg">
              ${summary.cashBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-slate-400 text-[10px] block mt-0.5 font-mono">
              Initial Capital: ${summary.initialCash.toLocaleString()}
            </span>
          </div>

          <div className="bg-slate-900/70 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[11px] block font-mono">HOLDINGS NOTIONAL</span>
            <span className="text-cyan-300 font-bold font-mono-numbers text-lg">
              ${summary.totalPositionValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-slate-400 text-[10px] block mt-0.5 font-mono">
              Across {positionsList.length} open position{positionsList.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="bg-slate-900/70 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[11px] block font-mono">UNREALIZED MTM P&L</span>
            <span className={`font-bold font-mono-numbers text-lg ${isUnrealizedPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
              {summary.unrealizedPnl >= 0 ? '+' : '-'}${Math.abs(summary.unrealizedPnl).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-slate-400 text-[10px] block mt-0.5 font-mono">
              Marked to live market tape
            </span>
          </div>

          <div className="bg-slate-900/70 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[11px] block font-mono">REALIZED CLOSED P&L</span>
            <span className={`font-bold font-mono-numbers text-lg ${isRealizedPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
              {summary.realizedPnl >= 0 ? '+' : '-'}${Math.abs(summary.realizedPnl).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-slate-400 text-[10px] block mt-0.5 font-mono">
              {paperAccount.closedTrades.length} closed trade round-trips
            </span>
          </div>
        </div>
      </div>

      {/* Open Positions Table */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4">
        <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-white text-xs tracking-wide">
              CURRENT OPEN PORTFOLIO POSITIONS ({positionsList.length})
            </h3>
          </div>
          <span className="text-slate-400 text-[11px] font-mono">
            Values update tick-by-tick with live market data
          </span>
        </div>

        {positionsList.length === 0 ? (
          <div className="py-8 text-center text-slate-400 font-mono text-xs">
            No open positions. Deploy a BUY execution algorithm on any stock or crypto to accumulate inventory!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px]">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase font-semibold">
                  <th className="py-2 px-2">INSTRUMENT</th>
                  <th className="py-2 px-2 text-right">QUANTITY</th>
                  <th className="py-2 px-2 text-right">AVG COST</th>
                  <th className="py-2 px-2 text-right">MARKET PRICE</th>
                  <th className="py-2 px-2 text-right">MARKET VALUE</th>
                  <th className="py-2 px-2 text-right">UNREALIZED P&L</th>
                  <th className="py-2 px-2 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {positionsList.map((pos) => {
                  const isPosProfitable = pos.unrealizedPnl >= 0;

                  return (
                    <tr key={pos.symbol} className="hover:bg-slate-900/60 transition-colors">
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-xs">{pos.symbol}</span>
                          <span className="text-[10px] text-slate-400 truncate max-w-[180px]">{pos.name}</span>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono-numbers text-white font-bold">
                        {pos.quantity.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-numbers text-slate-300">
                        ${pos.avgCostBasis.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-numbers text-cyan-300 font-bold">
                        ${pos.currentPrice.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-numbers text-slate-200">
                        ${pos.currentNotional.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </td>
                      <td className={`py-2 px-2 text-right font-mono-numbers font-bold ${
                        isPosProfitable ? 'text-emerald-400' : 'text-rose-400'
                      }`}>
                        {isPosProfitable ? '+' : '-'}${Math.abs(pos.unrealizedPnl).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        <span className="text-[10px] ml-1 font-normal opacity-80">
                          ({isPosProfitable ? '+' : ''}{pos.unrealizedPnlPct.toFixed(2)}%)
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right">
                        {onSelectPositionSymbol && (
                          <button
                            onClick={() => onSelectPositionSymbol(pos.symbol)}
                            className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded text-[10px] cursor-pointer"
                          >
                            Trade / Liquidate
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Two Column Section: Scenario Stress Tester & Closed Trades Ledger */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Scenario Stress Tester */}
        <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-3">
              <span className="font-bold text-white text-xs flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-cyan-400" />
                PORTFOLIO STRESS TESTER (PRICE SHOCK AUDIT)
              </span>
              <span className="text-cyan-300 font-mono font-bold">
                {stressShockPct > 0 ? `+${stressShockPct.toFixed(1)}%` : `${stressShockPct.toFixed(1)}%`} Shift
              </span>
            </div>
            <p className="text-slate-400 text-xs mb-3">
              Simulate broad market price fluctuations across all your held positions to calculate potential portfolio drawdown and capital at risk.
            </p>

            <input
              type="range"
              min="-10.0"
              max="10.0"
              step="0.5"
              value={stressShockPct}
              onChange={(e) => setStressShockPct(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />

            <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-1">
              <span>-10.0% Crash</span>
              <span>Baseline (0%)</span>
              <span>+10.0% Surge</span>
            </div>
          </div>

          <div className="mt-4 p-3 bg-slate-900/80 rounded border border-slate-800 font-mono">
            <div className="flex justify-between items-center mb-1">
              <span className="text-slate-400 text-[11px]">PROJECTED TOTAL EQUITY:</span>
              <span className="text-white font-bold text-sm">
                ${stressedTotalEquity.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            </div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-slate-400 text-[11px]">PROJECTED NET P&L:</span>
              <span className={`font-bold text-sm ${stressedNetPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {stressedNetPnl >= 0 ? '+' : '-'}${Math.abs(stressedNetPnl).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                <span className="text-xs ml-1 font-normal">({stressedNetPnl >= 0 ? '+' : ''}{stressedReturnPct.toFixed(2)}%)</span>
              </span>
            </div>
            <div className="flex justify-between items-center text-[10px] text-slate-400 pt-2 border-t border-slate-800">
              <span>PORTFOLIO CAPITAL IMPACT:</span>
              <span className="text-slate-300">
                {stressedTotalEquity - summary.totalEquity >= 0 ? '+$' : '-$'}
                {Math.abs(stressedTotalEquity - summary.totalEquity).toLocaleString(undefined, { maximumFractionDigits: 0 })} delta
              </span>
            </div>
          </div>
        </div>

        {/* Closed Trades History Ledger */}
        <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-3">
              <span className="font-bold text-white text-xs flex items-center gap-1.5">
                <History className="w-4 h-4 text-emerald-400" />
                RECENT REALIZED TRADES ({paperAccount.closedTrades.length})
              </span>
              <span className="text-emerald-400 font-mono font-bold">
                ${summary.realizedPnl.toLocaleString()} Total Realized
              </span>
            </div>

            {paperAccount.closedTrades.length === 0 ? (
              <div className="py-10 text-center text-slate-400 font-mono text-xs">
                No closed trades yet. When you sell an accumulated position, realized P&L is permanently booked here.
              </div>
            ) : (
              <div className="overflow-y-auto max-h-48 divide-y divide-slate-800/40">
                {paperAccount.closedTrades.map((tr) => (
                  <div key={tr.id} className="py-1.5 flex items-center justify-between font-mono text-[11px]">
                    <div>
                      <span className="font-bold text-white mr-1.5">{tr.symbol}</span>
                      <span className="text-slate-400 text-[10px]">{tr.quantity.toLocaleString()} shs @ ${tr.exitPrice.toFixed(2)}</span>
                    </div>
                    <div className="text-right">
                      <span className={`font-bold ${tr.realizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {tr.realizedPnl >= 0 ? '+' : '-'}${Math.abs(tr.realizedPnl).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 ml-1">({tr.realizedPnlPct >= 0 ? '+' : ''}{tr.realizedPnlPct.toFixed(1)}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 text-[10px] text-slate-400 bg-slate-900/60 p-2 rounded border border-slate-800">
            Realized profits/losses permanently adjust cash balance without resetting.
          </div>
        </div>
      </div>

      {/* Funding Modal */}
      {showFundingModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl max-w-md w-full p-4 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Wallet className="w-4 h-4 text-cyan-400" />
                Configure Paper Trading Capital
              </h3>
              <button onClick={() => setShowFundingModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <p className="text-slate-400 text-xs">
              Select your initial paper trading funding. Resetting will reset all cash, positions, and history to this starting capital.
            </p>

            <div className="grid grid-cols-2 gap-2">
              {[100000, 500000, 1000000, 5000000].map((amt) => (
                <button
                  key={amt}
                  onClick={() => handleApplyFunding(amt)}
                  className="py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-mono font-bold rounded-lg cursor-pointer transition-colors"
                >
                  ${(amt / 1000).toLocaleString()}k Capital
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
              <input
                type="number"
                step="50000"
                value={customFundingInput}
                onChange={(e) => setCustomFundingInput(e.target.value)}
                placeholder="Custom Amount"
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-white font-mono text-xs focus:outline-none focus:border-cyan-500"
              />
              <button
                onClick={() => handleApplyFunding(Number(customFundingInput) || 1000000)}
                className="px-4 py-1.5 bg-cyan-500 text-slate-950 font-bold rounded text-xs cursor-pointer"
              >
                Set Capital
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
