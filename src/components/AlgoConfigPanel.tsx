/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  BarChart3, 
  ChevronRight, 
  Clock, 
  Globe, 
  HelpCircle, 
  Layers, 
  Play, 
  RefreshCw, 
  Search, 
  Sliders, 
  Target, 
  TrendingDown, 
  TrendingUp, 
  Wallet, 
  Zap,
  ShieldAlert,
  AlertOctagon
} from 'lucide-react';
import { AlgoConfig, OrderSide, StrategyType, TradableAsset, VenueRouting } from '../algo/types';
import { STRATEGY_DETAILS } from '../data/mockAssets';
import { DirectorySymbol } from '../data/symbolsDirectory';
import { InstrumentSelectorModal } from './InstrumentSelectorModal';

interface AlgoConfigPanelProps {
  config: AlgoConfig;
  onChangeConfig: (newConfig: Partial<AlgoConfig>) => void;
  onDeploy: () => void;
  isExecuting: boolean;
  activeAsset: TradableAsset;
  onSelectNewAsset: (symbol: DirectorySymbol) => void;
  availableCash: number;
}

export const AlgoConfigPanel: React.FC<AlgoConfigPanelProps> = ({
  config,
  onChangeConfig,
  onDeploy,
  isExecuting,
  activeAsset,
  onSelectNewAsset,
  availableCash
}) => {
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const currentStrategyInfo = STRATEGY_DETAILS[config.strategy];
  const orderNotional = config.totalQuantity * activeAsset.currentPrice;
  const isOverBuyingPower = config.side === 'BUY' && orderNotional > availableCash;

  return (
    <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col gap-4 text-xs">
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-cyan-400" />
          <h2 className="font-bold text-sm text-white tracking-wide">ORDER & ALGORITHM CONFIGURATION</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">EST NOTIONAL:</span>
          <span className={`font-mono-numbers font-bold text-sm ${isOverBuyingPower ? 'text-amber-400' : 'text-cyan-300'}`}>
            ${orderNotional.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
        </div>
      </div>

      {/* Target Instrument Selector Button */}
      <div>
        <label className="block text-slate-400 text-[11px] font-semibold mb-1 uppercase tracking-wider">
          Target Instrument (NYSE · S&P 500 · NASDAQ · Crypto)
        </label>
        <button
          type="button"
          disabled={isExecuting}
          onClick={() => setIsModalOpen(true)}
          className="w-full bg-slate-900 hover:bg-slate-850 border border-slate-700/80 hover:border-cyan-500/80 rounded-lg p-2.5 flex items-center justify-between transition-all cursor-pointer disabled:opacity-50 text-left group"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-cyan-950/80 border border-cyan-800/80 flex items-center justify-center font-mono font-bold text-cyan-300 text-xs">
              {activeAsset.symbol.slice(0, 3)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold font-mono text-white text-sm">{activeAsset.symbol}</span>
                <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-1.5 py-0.2 rounded border border-slate-700">
                  {activeAsset.assetClass}
                </span>
                <span className="text-[11px] text-cyan-400 font-mono font-bold">
                  ${activeAsset.currentPrice.toFixed(2)}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate max-w-xs">
                {activeAsset.name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-400 group-hover:text-cyan-300">
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Browse 500+ Assets</span>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-cyan-300 transition-transform group-hover:translate-x-0.5" />
          </div>
        </button>
      </div>

      {/* Order Side: BUY or SELL */}
      <div>
        <label className="block text-slate-400 text-[11px] font-semibold mb-1 uppercase tracking-wider">
          Order Side
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isExecuting}
            onClick={() => onChangeConfig({ side: 'BUY' })}
            className={`py-2 px-3 rounded font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              config.side === 'BUY'
                ? 'bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-400'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
            } disabled:opacity-50`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            BUY (ACQUIRE)
          </button>
          <button
            type="button"
            disabled={isExecuting}
            onClick={() => onChangeConfig({ side: 'SELL' })}
            className={`py-2 px-3 rounded font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              config.side === 'SELL'
                ? 'bg-rose-600 text-white shadow-sm ring-1 ring-rose-400'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
            } disabled:opacity-50`}
          >
            <TrendingDown className="w-3.5 h-3.5" />
            SELL (LIQUIDATE)
          </button>
        </div>
      </div>

      {/* Algorithm Strategy Selection */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
            Execution Algorithm Strategy
          </label>
          <span className="text-[11px] text-cyan-400/90 font-medium">{currentStrategyInfo.tagline}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {(['vwap', 'twap', 'almgren-chriss', 'pov', 'iceberg', 'sniper'] as StrategyType[]).map((st) => {
            const isSelected = config.strategy === st;
            return (
              <button
                key={st}
                type="button"
                disabled={isExecuting}
                onClick={() => onChangeConfig({ strategy: st })}
                className={`p-2.5 rounded text-left border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-950/60 border-cyan-500/80 text-white ring-1 ring-cyan-500/50'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                } disabled:opacity-50`}
              >
                <div className="font-bold text-xs flex items-center justify-between">
                  <span>{st.toUpperCase()}</span>
                  {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />}
                </div>
                <div className="text-[10px] text-slate-400 mt-1 line-clamp-1">
                  {STRATEGY_DETAILS[st].tagline}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Total Volume & Preset Quantities */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="algo-order-qty" className="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
            Total Block Quantity (Units / Shares)
          </label>
          <div className="flex items-center gap-1">
            {[1000, 5000, 10000, 25000, 50000, 100000].map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={isExecuting}
                onClick={() => onChangeConfig({ totalQuantity: preset })}
                className="px-1.5 py-0.5 text-[10px] bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 rounded font-mono cursor-pointer disabled:opacity-50"
              >
                {preset >= 1000 ? `${preset / 1000}k` : preset}
              </button>
            ))}
          </div>
        </div>
        <input
          id="algo-order-qty"
          type="number"
          min="10"
          step="1000"
          value={config.totalQuantity}
          disabled={isExecuting}
          onChange={(e) => onChangeConfig({ totalQuantity: Math.max(1, Number(e.target.value)) })}
          className="w-full bg-slate-900 border border-slate-700/80 rounded px-3 py-2 text-white font-mono font-bold text-sm focus:outline-none focus:border-cyan-500 disabled:opacity-50"
        />
        {isOverBuyingPower && (
          <div className="text-[11px] text-amber-400 mt-1 font-mono flex items-center gap-1">
            <span>⚠ Notional exceeds available cash balance (${availableCash.toLocaleString()}).</span>
          </div>
        )}
      </div>

      {/* Execution Horizon & Slicing Frequency */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Duration */}
        <div>
          <label htmlFor="algo-duration-select" className="block text-slate-400 text-[11px] font-semibold mb-1 uppercase tracking-wider">
            Execution Horizon
          </label>
          <select
            id="algo-duration-select"
            value={config.durationSeconds}
            disabled={isExecuting}
            onChange={(e) => onChangeConfig({ durationSeconds: Number(e.target.value) })}
            className="w-full bg-slate-900 border border-slate-700/80 rounded px-2.5 py-2 text-white font-mono focus:outline-none focus:border-cyan-500 disabled:opacity-50 cursor-pointer"
          >
            <option value="60">1 Minute (Ultra Fast Test)</option>
            <option value="180">3 Minutes (Rapid Sim)</option>
            <option value="600">10 Minutes (Standard)</option>
            <option value="1800">30 Minutes (Deep Liquidity)</option>
            <option value="3600">1 Hour (Institutional)</option>
          </select>
        </div>

        {/* Slice Interval */}
        <div>
          <label htmlFor="algo-interval-select" className="block text-slate-400 text-[11px] font-semibold mb-1 uppercase tracking-wider">
            Slice Interval
          </label>
          <select
            id="algo-interval-select"
            value={config.sliceIntervalSeconds}
            disabled={isExecuting}
            onChange={(e) => onChangeConfig({ sliceIntervalSeconds: Number(e.target.value) })}
            className="w-full bg-slate-900 border border-slate-700/80 rounded px-2.5 py-2 text-white font-mono focus:outline-none focus:border-cyan-500 disabled:opacity-50 cursor-pointer"
          >
            <option value="3">Every 3 Seconds</option>
            <option value="5">Every 5 Seconds</option>
            <option value="10">Every 10 Seconds</option>
            <option value="30">Every 30 Seconds</option>
          </select>
        </div>

        {/* Routing Venue */}
        <div>
          <label htmlFor="algo-venue-select" className="block text-slate-400 text-[11px] font-semibold mb-1 uppercase tracking-wider">
            Routing Venue
          </label>
          <select
            id="algo-venue-select"
            value={config.venue}
            disabled={isExecuting}
            onChange={(e) => onChangeConfig({ venue: e.target.value as VenueRouting })}
            className="w-full bg-slate-900 border border-slate-700/80 rounded px-2.5 py-2 text-white font-mono focus:outline-none focus:border-cyan-500 disabled:opacity-50 cursor-pointer"
          >
            <option value="SMART_SOR">Smart Order Router (SOR)</option>
            <option value="DARK_POOL">Dark Pool Priority (CrossFinder)</option>
            <option value="LIT_PRIMARY">Lit Primary (NYSE/NASDAQ)</option>
            <option value="INTERNALIZER">Wholesale Internalizer</option>
          </select>
        </div>
      </div>

      {/* Strategy-Specific Tuning Sliders */}
      <div className="bg-slate-900/80 border border-slate-800 rounded p-3">
        <div className="font-semibold text-slate-300 text-[11px] mb-2 flex items-center justify-between">
          <span>ALGORITHM PARAMETERS & ANTI-DETECTION DEFENSE</span>
          <span className="text-slate-400">Adaptive Tuning</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Anti-HFT Jitter */}
          <div>
            <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
              <span>Random Jitter (% Slice Noise):</span>
              <span className="font-mono text-cyan-400">{(config.jitterPct * 100).toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="0.30"
              step="0.05"
              value={config.jitterPct}
              disabled={isExecuting}
              onChange={(e) => onChangeConfig({ jitterPct: Number(e.target.value) })}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="text-[10px] text-slate-400 mt-0.5">
              Obfuscates slice volume and intervals to defeat HFT reverse-engineering.
            </div>
          </div>

          {/* Conditional slider based on strategy */}
          {config.strategy === 'pov' && (
            <div>
              <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
                <span>POV Target Participation Rate:</span>
                <span className="font-mono text-cyan-400">{(config.povTargetRate * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.40"
                step="0.05"
                value={config.povTargetRate}
                disabled={isExecuting}
                onChange={(e) => onChangeConfig({ povTargetRate: Number(e.target.value) })}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="text-[10px] text-slate-400 mt-0.5">
                Caps maximum order slice as percentage of continuous tape volume.
              </div>
            </div>
          )}

          {config.strategy === 'almgren-chriss' && (
            <div>
              <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
                <span>Risk Aversion (λ Parameter):</span>
                <span className="font-mono text-cyan-400">{(config.riskAversionLambda * 10000).toFixed(1)}e-4</span>
              </div>
              <input
                type="range"
                min="0.00001"
                max="0.001"
                step="0.00005"
                value={config.riskAversionLambda}
                disabled={isExecuting}
                onChange={(e) => onChangeConfig({ riskAversionLambda: Number(e.target.value) })}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="text-[10px] text-slate-400 mt-0.5">
                Higher = Front-loads execution to avoid timing risk. Lower = Minimizes market impact.
              </div>
            </div>
          )}

          {config.strategy === 'iceberg' && (
            <div>
              <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
                <span>Visible Display Tip Quantity:</span>
                <span className="font-mono text-cyan-400">{config.icebergDisplayQty} shares</span>
              </div>
              <input
                type="range"
                min="100"
                max="2500"
                step="100"
                value={config.icebergDisplayQty}
                disabled={isExecuting}
                onChange={(e) => onChangeConfig({ icebergDisplayQty: Number(e.target.value) })}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="text-[10px] text-slate-400 mt-0.5">
                Exposed tip to public order book; rest remains in dark algorithmic reserve.
              </div>
            </div>
          )}

          {(config.strategy === 'twap' || config.strategy === 'vwap' || config.strategy === 'sniper') && (
            <div>
              <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
                <span>Urgency Bias:</span>
                <span className="font-mono text-cyan-400">{config.urgency}</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['PASSIVE', 'NEUTRAL', 'AGGRESSIVE'] as const).map((urg) => (
                  <button
                    key={urg}
                    type="button"
                    disabled={isExecuting}
                    onClick={() => onChangeConfig({ urgency: urg })}
                    className={`py-1 text-[10px] rounded font-semibold cursor-pointer border ${
                      config.urgency === urg
                        ? 'bg-cyan-900/60 border-cyan-400 text-cyan-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    } disabled:opacity-50`}
                  >
                    {urg}
                  </button>
                ))}
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                Passive: Posts at inside bid/ask. Aggressive: Sweeps top of book.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Circuit Breaker Master Toggle Control */}
      <div className={`p-2.5 rounded-lg border flex items-center justify-between text-xs font-mono transition-all ${
        config.circuitBreakersEnabled !== false
          ? 'bg-slate-900/80 border-slate-800'
          : 'bg-amber-950/40 border-amber-600/80 text-amber-300'
      }`}>
        <div className="flex items-center gap-2">
          <ShieldAlert className={`w-4 h-4 ${config.circuitBreakersEnabled !== false ? 'text-cyan-400' : 'text-amber-400'}`} />
          <div>
            <span className="font-bold text-white block">CIRCUIT BREAKERS</span>
            <span className="text-[10px] text-slate-400">
              {config.circuitBreakersEnabled !== false 
                ? 'Spread & slippage protection active' 
                : 'OFF - Unrestricted execution override'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onChangeConfig({ circuitBreakersEnabled: !(config.circuitBreakersEnabled !== false) })}
          className={`px-3 py-1.5 rounded font-bold text-[11px] cursor-pointer transition-all border ${
            config.circuitBreakersEnabled !== false
              ? 'bg-emerald-950/80 text-emerald-400 border-emerald-700 hover:bg-amber-900/50 hover:text-amber-300'
              : 'bg-amber-600 text-slate-950 border-amber-500 font-black'
          }`}
        >
          {config.circuitBreakersEnabled !== false ? 'ACTIVE (ON)' : 'TURNED OFF'}
        </button>
      </div>

      {/* Deploy Button */}
      <button
        type="button"
        onClick={onDeploy}
        disabled={isExecuting}
        className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-sm tracking-wide rounded shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
      >
        <Play className="w-4 h-4 fill-current" />
        {isExecuting ? 'ALGORITHM EXECUTION IN PROGRESS...' : `DEPLOY ${config.side} EXECUTION ALGORITHM`}
      </button>

      {/* Instrument Selection Modal */}
      <InstrumentSelectorModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSelectSymbol={onSelectNewAsset}
        selectedSymbol={activeAsset.symbol}
      />
    </div>
  );
};
