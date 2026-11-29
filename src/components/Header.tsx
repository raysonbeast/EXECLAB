/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Activity, 
  AlertOctagon, 
  BookOpen, 
  Cpu, 
  DollarSign, 
  Globe, 
  Layers, 
  Play, 
  Pause, 
  RotateCcw, 
  ShieldAlert, 
  SlidersHorizontal, 
  TrendingUp, 
  Wallet,
  Code,
  Calculator
} from 'lucide-react';
import { ExecutionStatus } from '../algo/types';

interface HeaderProps {
  activeTab: 'terminal' | 'pnl' | 'lab' | 'formula' | 'risk' | 'code';
  setActiveTab: (tab: 'terminal' | 'pnl' | 'lab' | 'formula' | 'risk' | 'code') => void;
  status: ExecutionStatus;
  speed: number;
  setSpeed: (speed: number) => void;
  onPauseResume: () => void;
  onKillSwitch: () => void;
  onReset: () => void;
  symbol: string;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  hasFills: boolean;
  totalEquity: number;
  cashBalance: number;
  isLiveFeed: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  status,
  speed,
  setSpeed,
  onPauseResume,
  onKillSwitch,
  onReset,
  symbol,
  unrealizedPnl,
  unrealizedPnlPct,
  hasFills,
  totalEquity,
  cashBalance,
  isLiveFeed
}) => {
  const isPnlPositive = unrealizedPnl >= 0;

  const getStatusBadge = () => {
    switch (status) {
      case 'RUNNING':
        return (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 bg-emerald-950/80 border border-emerald-800/80 px-2.5 py-1 rounded whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            ALGO ACTIVE
          </span>
        );
      case 'PAUSED':
        return (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 bg-amber-950/80 border border-amber-800/80 px-2.5 py-1 rounded whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            PAUSED
          </span>
        );
      case 'HALTED_CIRCUIT_BREAKER':
        return (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-400 bg-rose-950/80 border border-rose-800/80 px-2.5 py-1 rounded whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
            CIRCUIT BREAKER HALT
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-400 bg-sky-950/80 border border-sky-800/80 px-2.5 py-1 rounded whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-sky-400" />
            COMPLETED
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400 bg-slate-900 border border-slate-800 px-2.5 py-1 rounded whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-slate-500" />
            IDLE / READY
          </span>
        );
    }
  };

  return (
    <header className="border-b border-slate-800 bg-[#090c13] px-4 py-2 sticky top-0 z-30 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Brand & Market Stats */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded bg-gradient-to-br from-cyan-500 to-blue-700 flex items-center justify-center text-white font-bold text-sm tracking-wider shadow-sm shrink-0">
              <Cpu className="w-4 h-4 text-cyan-200" />
            </div>
            <div>
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="font-bold tracking-tight text-white text-base">EXEC<span className="text-cyan-400">LAB</span></span>
                <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-700/60 whitespace-nowrap">
                  HVT-EXEC v5.0
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 whitespace-nowrap">
                <span className="flex items-center gap-1 text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {isLiveFeed ? 'LIVE MARKET FEED' : 'TAPE DIRECT'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-cyan-300 font-mono-numbers">0.42ms</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-numbers text-white font-bold">{symbol}</span>
              </div>
            </div>
          </div>

          {/* Paper Account Capital Badge in Header */}
          <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-slate-800 font-mono text-xs shrink-0">
            {getStatusBadge()}

            <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-800 px-2.5 py-1 rounded whitespace-nowrap">
              <span className="text-slate-400 text-[10px]">EQUITY:</span>
              <span className="font-bold text-white font-mono-numbers">
                ${totalEquity.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
              <span className="text-slate-600">|</span>
              <span className="text-slate-400 text-[10px]">CASH:</span>
              <span className="font-bold text-cyan-300 font-mono-numbers">
                ${cashBalance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            </div>

            {/* Quick Live P&L Pill in Header */}
            {hasFills && (
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-mono font-bold transition-all whitespace-nowrap ${
                isPnlPositive 
                  ? 'bg-emerald-950/60 border-emerald-700/80 text-emerald-300' 
                  : 'bg-rose-950/60 border-rose-700/80 text-rose-300'
              }`}>
                <Wallet className="w-3.5 h-3.5" />
                <span>P&L:</span>
                <span>{isPnlPositive ? '+' : '-'}${Math.abs(unrealizedPnl).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                <span className="text-[10px] opacity-80">({isPnlPositive ? '+' : ''}{unrealizedPnlPct.toFixed(2)}%)</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Actions & Simulation Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Speed Selector */}
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded p-0.5 text-[11px] font-mono whitespace-nowrap">
            <span className="text-slate-400 px-1.5 hidden md:inline">SPEED</span>
            {[1, 5, 20].map((s) => (
              <button
                key={s}
                onClick={() => setSpeed(s)}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  speed === s
                    ? 'bg-slate-700 text-cyan-300 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title={`Simulation speed ${s}x`}
              >
                {s}x
              </button>
            ))}
          </div>

          {/* Pause / Resume Button */}
          {status === 'RUNNING' && (
            <button
              onClick={onPauseResume}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 rounded cursor-pointer transition-colors whitespace-nowrap"
              title="Pause algorithmic order slicing"
            >
              <Pause className="w-3.5 h-3.5" />
              Pause
            </button>
          )}

          {status === 'PAUSED' && (
            <button
              onClick={onPauseResume}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 rounded cursor-pointer transition-colors whitespace-nowrap"
              title="Resume algorithmic execution"
            >
              <Play className="w-3.5 h-3.5" />
              Resume
            </button>
          )}

          {/* Reset Engine Button */}
          <button
            onClick={onReset}
            className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800 rounded cursor-pointer transition-colors"
            title="Reset Simulation State"
            aria-label="Reset Simulation State"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Emergency Kill Switch */}
          <button
            onClick={onKillSwitch}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white rounded cursor-pointer transition-colors shadow-sm active:scale-95 whitespace-nowrap"
            title="Immediate emergency cancellation of all working and pending slices"
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            KILL SWITCH
          </button>
        </div>
      </div>

      {/* Navigation Tabs Row */}
      <nav className="flex items-center gap-1.5 bg-slate-900/90 p-1 rounded-lg border border-slate-800 text-xs overflow-x-auto" aria-label="Terminal Navigation">
        <button
          onClick={() => setActiveTab('terminal')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'terminal' 
              ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm' 
              : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          Execution Terminal
        </button>

        <button
          onClick={() => setActiveTab('pnl')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'pnl' 
              ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm' 
              : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Wallet className={`w-3.5 h-3.5 ${activeTab === 'pnl' ? 'text-slate-950' : 'text-emerald-400'}`} />
          Paper Portfolio & P&L
        </button>

        <button
          onClick={() => setActiveTab('lab')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'lab' 
              ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm' 
              : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Strategy Lab & Backtest
        </button>

        <button
          onClick={() => setActiveTab('formula')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'formula' 
              ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm' 
              : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Calculator className={`w-3.5 h-3.5 ${activeTab === 'formula' ? 'text-slate-950' : 'text-cyan-400'}`} />
          <span>Custom Formula Lab</span>
          <span className={`text-[9px] px-1 py-0.2 rounded border font-mono ${
            activeTab === 'formula'
              ? 'bg-slate-950/20 text-slate-950 border-slate-950/30'
              : 'bg-cyan-950/80 text-cyan-300 border-cyan-700/60'
          }`}>
            EQUATIONS
          </span>
        </button>

        <button
          onClick={() => setActiveTab('risk')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'risk' 
              ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm' 
              : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          Risk & Circuit Breakers
        </button>

        <button
          onClick={() => setActiveTab('code')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'code' 
              ? 'bg-amber-400 text-slate-950 font-bold shadow-sm' 
              : 'text-amber-300 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Code className={`w-3.5 h-3.5 ${activeTab === 'code' ? 'text-slate-950' : 'text-amber-400'}`} />
          <span>Python & C++ Engine</span>
          <span className={`text-[9px] px-1 py-0.2 rounded border font-mono ${
            activeTab === 'code'
              ? 'bg-slate-950/20 text-slate-950 border-slate-950/30'
              : 'bg-amber-950/80 text-amber-300 border-amber-700/60'
          }`}>
            ACTIVE
          </span>
        </button>
      </nav>
    </header>
  );
};
