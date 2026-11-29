/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  AlertOctagon, 
  AlertTriangle, 
  Check, 
  HelpCircle, 
  Lock, 
  Radio, 
  Shield, 
  ShieldAlert, 
  Zap 
} from 'lucide-react';
import { AlgoConfig } from '../algo/types';

interface RiskLimitsPanelProps {
  config: AlgoConfig;
  onChangeConfig: (newConfig: Partial<AlgoConfig>) => void;
  onSimulateShock: () => void;
  isExecuting: boolean;
}

export const RiskLimitsPanel: React.FC<RiskLimitsPanelProps> = ({
  config,
  onChangeConfig,
  onSimulateShock,
  isExecuting
}) => {
  const [collarEnabled, setCollarEnabled] = useState<boolean>(true);
  const [maxParticipationCap, setMaxParticipationCap] = useState<number>(20); // 20% max market share

  const areBreakersOn = config.circuitBreakersEnabled !== false;

  return (
    <div className="p-4 flex flex-col gap-4 text-xs max-w-5xl mx-auto">
      {/* Risk Banner & Master Toggle Button */}
      <div className={`border rounded-xl p-5 transition-all ${
        areBreakersOn 
          ? 'bg-[#0b0e17] border-slate-800' 
          : 'bg-amber-950/30 border-amber-500/80 shadow-[0_0_20px_rgba(245,158,11,0.15)]'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold ${
              areBreakersOn 
                ? 'bg-rose-950/80 border border-rose-800 text-rose-400' 
                : 'bg-amber-950/80 border border-amber-600 text-amber-400'
            }`}>
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-wide">
                  CIRCUIT BREAKER SAFETY SYSTEM
                </h2>
                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                  areBreakersOn 
                    ? 'text-emerald-400 bg-emerald-950/80 border-emerald-800' 
                    : 'text-amber-400 bg-amber-950/80 border-amber-700'
                }`}>
                  {areBreakersOn ? 'CIRCUIT BREAKERS ACTIVE' : 'CIRCUIT BREAKERS DISABLED'}
                </span>
              </div>
              <p className="text-slate-400 text-xs mt-0.5">
                {areBreakersOn 
                  ? 'Guards large block orders from sudden spread blow-outs, illiquidity, and toxic slippage.' 
                  : 'All circuit breaker halts, spread limits, and slippage cutoffs are bypassed. Trades will execute uninterrupted.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* THE MASTER BUTTON TO TURN OFF / ON CIRCUIT BREAKERS COMPLETELY */}
            <button
              type="button"
              onClick={() => onChangeConfig({ circuitBreakersEnabled: !areBreakersOn })}
              className={`px-4 py-2.5 rounded-lg font-mono font-bold text-xs flex items-center gap-2 cursor-pointer transition-all shadow-md active:scale-95 ${
                areBreakersOn 
                  ? 'bg-amber-600 hover:bg-amber-500 text-slate-950 ring-1 ring-amber-400' 
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white ring-1 ring-emerald-400'
              }`}
            >
              <AlertOctagon className="w-4 h-4" />
              {areBreakersOn ? 'TURN OFF CIRCUIT BREAKERS' : 'ENABLE CIRCUIT BREAKERS'}
            </button>

            <button
              type="button"
              onClick={onSimulateShock}
              disabled={!isExecuting || !areBreakersOn}
              className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-300 hover:text-white border border-slate-700 font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-sm transition-all text-xs"
              title="Test circuit breaker trigger"
            >
              <Zap className="w-3.5 h-3.5 text-rose-400" />
              Test Trigger
            </button>
          </div>
        </div>

        {/* Warning notification when turned OFF */}
        {!areBreakersOn && (
          <div className="mt-4 p-3 bg-amber-900/40 border border-amber-600/70 rounded-lg text-amber-200 text-xs flex items-center gap-2 font-mono animate-in fade-in">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>OVERRIDE ENGAGED:</strong> All automated circuit breakers are completely shut off. The algorithm will execute unthrottled without pausing for price drift, spread blowout, or adverse slippage.
            </span>
          </div>
        )}
      </div>

      {/* Main Guardrails Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Guardrail 1: Max Slippage Cutoff */}
        <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-3">
              <span className="font-bold text-white flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                MAX SLIPPAGE TOLERANCE
              </span>
              <span className="text-amber-400 font-mono font-bold">{config.maxSlippageBps.toFixed(1)} bps</span>
            </div>
            <p className="text-slate-400 text-xs mb-3">
              If an individual slice experiences slippage exceeding this threshold relative to the arrival quote, the algorithm instantly pauses execution to prevent toxic fills.
            </p>
            <input
              type="range"
              min="5"
              max="50"
              step="1"
              value={config.maxSlippageBps}
              onChange={(e) => onChangeConfig({ maxSlippageBps: Number(e.target.value) })}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
          <div className="mt-3 text-[11px] text-slate-400 flex items-center justify-between bg-slate-900/60 p-2 rounded border border-slate-800">
            <span>Tight (5 bps)</span>
            <span className="text-cyan-300 font-bold">Recommended: 12-15 bps</span>
            <span>Permissive (50 bps)</span>
          </div>
        </div>

        {/* Guardrail 2: Spread Blowout Halt */}
        <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-3">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-rose-400" />
                SPREAD BLOW-OUT CIRCUIT BREAKER
              </span>
              <span className="text-rose-400 font-mono font-bold">{config.maxSpreadBpsHalt.toFixed(1)} bps</span>
            </div>
            <p className="text-slate-400 text-xs mb-3">
              Monitors the top-of-book inside bid/ask spread. If liquidity evaporates or market makers pull quotes (spread &gt; threshold), the algo halts until spread normalizes.
            </p>
            <input
              type="range"
              min="3"
              max="25"
              step="1"
              value={config.maxSpreadBpsHalt}
              onChange={(e) => onChangeConfig({ maxSpreadBpsHalt: Number(e.target.value) })}
              className="w-full accent-rose-400 cursor-pointer"
            />
          </div>
          <div className="mt-3 text-[11px] text-slate-400 flex items-center justify-between bg-slate-900/60 p-2 rounded border border-slate-800">
            <span>Ultra Conservative (3 bps)</span>
            <span className="text-cyan-300 font-bold">Standard (8-10 bps)</span>
            <span>Volatile (25 bps)</span>
          </div>
        </div>

        {/* Guardrail 3: Market Participation Rate Cap */}
        <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-3">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-cyan-400" />
                MAX MARKET PARTICIPATION CAP
              </span>
              <span className="text-cyan-400 font-mono font-bold">{maxParticipationCap}% Tape</span>
            </div>
            <p className="text-slate-400 text-xs mb-3">
              Guarantees the algorithm will never consume more than {maxParticipationCap}% of total public market tape volume, suppressing information leakage and market manipulation flags.
            </p>
            <input
              type="range"
              min="5"
              max="35"
              step="1"
              value={maxParticipationCap}
              onChange={(e) => setMaxParticipationCap(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
          <div className="mt-3 text-[11px] text-slate-400 flex items-center justify-between bg-slate-900/60 p-2 rounded border border-slate-800">
            <span>Passive (5%)</span>
            <span className="text-cyan-300 font-bold">Institutional Norm (15-20%)</span>
            <span>Aggressive (35%)</span>
          </div>
        </div>

        {/* Guardrail 4: Price Collar & Fat-Finger Protection */}
        <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-3">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-emerald-400" />
                LIMIT PRICE COLLAR (FAT-FINGER)
              </span>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={collarEnabled}
                  onChange={(e) => setCollarEnabled(e.target.checked)}
                  className="rounded text-cyan-500 accent-cyan-500"
                />
                <span className="text-[10px] text-slate-300 font-mono">ACTIVE</span>
              </label>
            </div>
            <p className="text-slate-400 text-xs mb-3">
              Enforces a strict price collar ceiling (for BUY) or floor (for SELL). If price drifts past this limit, all working slices are canceled immediately.
            </p>
            <div className="flex items-center gap-2">
              <span className="text-slate-400 font-mono">COLLAR LIMIT:</span>
              <input
                type="number"
                step="0.50"
                disabled={!collarEnabled}
                value={config.limitPrice || 142.50}
                onChange={(e) => onChangeConfig({ limitPrice: Number(e.target.value) })}
                className="w-32 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white font-mono font-bold focus:outline-none focus:border-cyan-500 disabled:opacity-40"
              />
              <span className="text-slate-500 text-[10px]">USD</span>
            </div>
          </div>
          <div className="mt-3 text-[11px] text-slate-400 bg-slate-900/60 p-2 rounded border border-slate-800">
            Protects order against executing in rogue out-of-band market prints.
          </div>
        </div>
      </div>
    </div>
  );
};
