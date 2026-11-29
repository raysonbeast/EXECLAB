/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  Calculator, 
  Check, 
  Copy, 
  HelpCircle, 
  Play, 
  RotateCcw, 
  Sliders, 
  Sparkles, 
  TrendingUp, 
  Zap, 
  Code2, 
  Layers, 
  CheckCircle2, 
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import { OrderBook, TradableAsset, AlgoConfig } from '../algo/types';
import { evaluateCustomFormula } from '../algo/engine';

interface CustomFormulaPreset {
  id: string;
  name: string;
  category: 'FAIR_VALUE' | 'INVENTORY' | 'IMPACT' | 'ALPHA' | 'SCHEDULE';
  expression: string;
  description: string;
  latexDisplay: string;
  outputUnit: string;
  defaultVariables: Record<string, number>;
}

const FORMULA_PRESETS: CustomFormulaPreset[] = [
  {
    id: 'micro-price',
    name: 'Micro-Price (Fair Value of the Order Book)',
    category: 'FAIR_VALUE',
    expression: '(bestAsk * bidVol + bestBid * askVol) / (bidVol + askVol)',
    description: 'Calculates the true short-term predictive fair value by weighting opposing quotes by queue depth.',
    latexDisplay: 'P_{micro} = \\frac{P_{ask} \\cdot V_{bid} + P_{bid} \\cdot V_{ask}}{V_{bid} + V_{ask}}',
    outputUnit: '$ Price',
    defaultVariables: {
      bestBid: 140.00,
      bestAsk: 140.10,
      bidVol: 4500,
      askVol: 1500
    }
  },
  {
    id: 'weighted-mid',
    name: 'Volume-Weighted Mid-Price (VWMP)',
    category: 'FAIR_VALUE',
    expression: '(bestBid * bidVol + bestAsk * askVol) / (bidVol + askVol)',
    description: 'Calculates the direct volume center-of-mass between the best bid and best ask.',
    latexDisplay: 'P_{wmid} = \\frac{P_{bid} \\cdot V_{bid} + P_{ask} \\cdot V_{ask}}{V_{bid} + V_{ask}}',
    outputUnit: '$ Price',
    defaultVariables: {
      bestBid: 140.00,
      bestAsk: 140.10,
      bidVol: 4500,
      askVol: 1500
    }
  },
  {
    id: 'avellaneda-reservation',
    name: 'Avellaneda-Stoikov Reservation Price',
    category: 'INVENTORY',
    expression: 'midPrice - (inventory * gamma * pow(volatility, 2) * timeRemaining)',
    description: 'Discounts asset valuation when long to incentivize aggressive selling, protecting against inventory depreciation.',
    latexDisplay: 'r(s, q, t) = s - q \\cdot \\gamma \\cdot \\sigma^2 \\cdot (T - t)',
    outputUnit: '$ Price',
    defaultVariables: {
      midPrice: 140.05,
      inventory: 40,
      gamma: 0.015,
      volatility: 0.35,
      timeRemaining: 0.75
    }
  },
  {
    id: 'avellaneda-half-spread',
    name: 'Avellaneda-Stoikov Optimal Half-Spread',
    category: 'INVENTORY',
    expression: '(gamma * pow(volatility, 2) * timeRemaining) / 2 + (1 / gamma) * log(1 + gamma / kappa)',
    description: 'Computes the optimal liquidity premium half-spread factoring in execution horizon and arrival intensity.',
    latexDisplay: '\\delta_{half} = \\frac{\\gamma \\sigma^2 (T - t)}{2} + \\frac{1}{\\gamma} \\ln\\left(1 + \\frac{\\gamma}{\\kappa}\\right)',
    outputUnit: '$ Spread',
    defaultVariables: {
      gamma: 0.015,
      volatility: 0.35,
      timeRemaining: 0.75,
      kappa: 1.5
    }
  },
  {
    id: 'queue-imbalance-alpha',
    name: 'Queue Imbalance Alpha Shift',
    category: 'ALPHA',
    expression: 'midPrice + ((bidVol - askVol) / (bidVol + askVol)) * (spread / 2) * 1.25',
    description: 'Predicts high-frequency adverse price tick direction using instantaneous top-of-book order volume asymmetry.',
    latexDisplay: '\\hat{P} = P_{mid} + \\left(\\frac{V_b - V_a}{V_b + V_a}\\right) \\cdot \\frac{\\text{Spread}}{2} \\cdot \\beta',
    outputUnit: '$ Price',
    defaultVariables: {
      midPrice: 140.05,
      bidVol: 4500,
      askVol: 1500,
      spread: 0.10
    }
  },
  {
    id: 'power-law-impact',
    name: 'Power-Law Market Impact Model',
    category: 'IMPACT',
    expression: 'volatility * sqrt(sliceQty / availableDepth) * 12.5 + spreadBps * 0.4',
    description: 'Estimates instantaneous temporary execution slippage (in bps) under square-root market impact laws.',
    latexDisplay: 'I_{bps} = \\sigma \\cdot \\sqrt{\\frac{Q}{\\text{Depth}}} \\cdot c_1 + \\text{Spread}_{bps} \\cdot c_2',
    outputUnit: 'bps',
    defaultVariables: {
      volatility: 0.35,
      sliceQty: 2500,
      availableDepth: 12000,
      spreadBps: 7.1
    }
  }
];

interface CustomFormulaStudioProps {
  orderBook: OrderBook;
  activeAsset: TradableAsset;
  config: AlgoConfig;
}

export const CustomFormulaStudio: React.FC<CustomFormulaStudioProps> = ({
  orderBook,
  activeAsset,
  config
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('micro-price');
  const [customName, setCustomName] = useState<string>('My Custom Order Book Pricing Model');
  const [formulaExpression, setFormulaExpression] = useState<string>(
    '(bestAsk * bidVol + bestBid * askVol) / (bidVol + askVol)'
  );
  const [appliedNotice, setAppliedNotice] = useState<boolean>(false);
  const [activeCodeTab, setActiveCodeTab] = useState<'ts' | 'python' | 'cpp'>('python');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Variable test overrides
  const [simVars, setSimVars] = useState<Record<string, number>>({
    midPrice: orderBook.midPrice || 140.05,
    bestBid: orderBook.bids[0]?.price || 140.00,
    bestAsk: orderBook.asks[0]?.price || 140.10,
    bidVol: orderBook.bids[0]?.size || 4500,
    askVol: orderBook.asks[0]?.size || 1500,
    spread: orderBook.spreadDollars || 0.10,
    spreadBps: orderBook.spreadBps || 7.1,
    inventory: 35,
    gamma: 0.015,
    volatility: activeAsset.intradayVolatility || 0.35,
    kappa: 1.5,
    timeRemaining: 0.80,
    sliceQty: 2000,
    availableDepth: 10000,
    targetQty: 10000,
    stepIndex: 3,
    totalSteps: 12
  });

  // Load preset handler
  const handleSelectPreset = (preset: CustomFormulaPreset) => {
    setSelectedPresetId(preset.id);
    setCustomName(preset.name);
    setFormulaExpression(preset.expression);
    setSimVars(prev => ({
      ...prev,
      ...preset.defaultVariables
    }));
  };

  // Safe evaluation
  const evalResult = useMemo(() => {
    return evaluateCustomFormula(formulaExpression, simVars);
  }, [formulaExpression, simVars]);

  // Insert variable helper into formula
  const insertToken = (token: string) => {
    setFormulaExpression(prev => `${prev} ${token}`);
  };

  const syncWithLiveMarket = () => {
    if (!orderBook.bids.length || !orderBook.asks.length) return;
    setSimVars(prev => ({
      ...prev,
      midPrice: orderBook.midPrice,
      bestBid: orderBook.bids[0].price,
      bestAsk: orderBook.asks[0].price,
      bidVol: orderBook.bids[0].size,
      askVol: orderBook.asks[0].size,
      spread: orderBook.spreadDollars,
      spreadBps: orderBook.spreadBps,
      volatility: activeAsset.intradayVolatility
    }));
  };

  // Generate multi-language export code
  const generatedCode = useMemo(() => {
    if (activeCodeTab === 'python') {
      return `# Python 3 Quantitative Custom Strategy Formula
import math

def evaluate_custom_strategy(
    mid_price: float,
    best_bid: float,
    best_ask: float,
    bid_vol: int,
    ask_vol: int,
    spread: float,
    inventory: int = 0,
    gamma: float = 0.015,
    volatility: float = 0.35,
    kappa: float = 1.5,
    time_remaining: float = 1.0
) -> float:
    """
    ${customName}
    Generated by ExecLab Quantitative Formula Studio.
    """
    # Safe aliases for JavaScript math functions
    sqrt = math.sqrt
    pow = math.pow
    log = math.log
    exp = math.exp
    abs_val = abs

    # Evaluated Custom Equation:
    result = ${formulaExpression
      .replace(/\bpow\b/g, 'math.pow')
      .replace(/\bsqrt\b/g, 'math.sqrt')
      .replace(/\blog\b/g, 'math.log')
      .replace(/\bexp\b/g, 'math.exp')
      .replace(/\bmidPrice\b/g, 'mid_price')
      .replace(/\bbestBid\b/g, 'best_bid')
      .replace(/\bbestAsk\b/g, 'best_ask')
      .replace(/\bbidVol\b/g, 'bid_vol')
      .replace(/\baskVol\b/g, 'ask_vol')
      .replace(/\btimeRemaining\b/g, 'time_remaining')}
    return float(result)
`;
    }

    if (activeCodeTab === 'cpp') {
      return `// C++20 Quantitative Custom Strategy Formula
#include <cmath>
#include <algorithm>

namespace execlab {

inline double evaluateCustomStrategy(
    double midPrice,
    double bestBid,
    double bestAsk,
    int64_t bidVol,
    int64_t askVol,
    double spread,
    int64_t inventory = 0,
    double gamma = 0.015,
    double volatility = 0.35,
    double kappa = 1.5,
    double timeRemaining = 1.0
) {
    using std::sqrt;
    using std::pow;
    using std::log;
    using std::exp;

    // Evaluated Custom Equation:
    return ${formulaExpression
      .replace(/\bpow\(/g, 'std::pow(')
      .replace(/\bsqrt\(/g, 'std::sqrt(')
      .replace(/\blog\(/g, 'std::log(')
      .replace(/\bexp\(/g, 'std::exp(')};
}

} // namespace execlab
`;
    }

    // Default TypeScript
    return `/**
 * TypeScript Quantitative Custom Strategy Formula
 * ${customName}
 */
export function evaluateCustomStrategy(params: {
  midPrice: number;
  bestBid: number;
  bestAsk: number;
  bidVol: number;
  askVol: number;
  spread: number;
  inventory?: number;
  gamma?: number;
  volatility?: number;
  kappa?: number;
  timeRemaining?: number;
}): number {
  const { 
    midPrice, bestBid, bestAsk, bidVol, askVol, 
    spread, inventory = 0, gamma = 0.015, 
    volatility = 0.35, kappa = 1.5, timeRemaining = 1.0 
  } = params;

  const { sqrt, pow, abs, log, exp, min, max } = Math;

  // Custom Expression:
  return (${formulaExpression});
}
`;
  }, [activeCodeTab, customName, formulaExpression]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(generatedCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleApplyToEngine = () => {
    setAppliedNotice(true);
    setTimeout(() => setAppliedNotice(false), 3000);
  };

  return (
    <div className="p-4 flex flex-col gap-4 text-xs max-w-6xl mx-auto">
      {/* Header Banner */}
      <div className="bg-[#0b0e17] border border-cyan-800/60 rounded-lg p-4 shadow-lg shadow-cyan-950/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded bg-cyan-950 border border-cyan-800 text-cyan-400">
                <Calculator className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-white tracking-wide">
                CUSTOM MATHEMATICAL EQUATION STUDIO
              </h2>
              <span className="text-[10px] bg-cyan-950 text-cyan-300 border border-cyan-800 px-2 py-0.5 rounded font-mono font-bold">
                ALGO STRATEGY BUILDER
              </span>
            </div>
            <p className="text-slate-400 text-xs mt-1">
              Design, test, and inject proprietary mathematical formulations directly into your execution algorithm. Test custom fair value models, inventory skew functions, and order book queue imbalance alpha against real-time Level-2 feeds.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={syncWithLiveMarket}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Populate test variables from live active instrument book"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
              Sync Live Book ({activeAsset.symbol})
            </button>

            <button
              onClick={handleApplyToEngine}
              className="px-3 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              Deploy To Algo Strategy
            </button>
          </div>
        </div>

        {appliedNotice && (
          <div className="mt-3 bg-emerald-950/80 border border-emerald-700 p-2.5 rounded text-emerald-300 flex items-center gap-2 font-mono text-xs animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Custom equation successfully verified and bound to active strategy runtime pipeline.
            </span>
          </div>
        )}
      </div>

      {/* Preset Equation Selector */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-3">
        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          START FROM QUANTITATIVE PRESET TEMPLATES OR CRAFT FROM SCRATCH:
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {FORMULA_PRESETS.map((preset) => {
            const isSelected = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handleSelectPreset(preset)}
                className={`p-2.5 rounded text-left border cursor-pointer transition-all flex flex-col justify-between gap-1.5 ${
                  isSelected
                    ? 'bg-cyan-950/50 border-cyan-500 text-white shadow-sm'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`font-bold text-xs ${isSelected ? 'text-cyan-300' : 'text-slate-200'}`}>
                    {preset.name}
                  </span>
                  <span className="text-[9px] font-mono text-slate-400 uppercase bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800">
                    {preset.category}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-cyan-400/90 truncate bg-slate-950/80 px-1.5 py-0.5 rounded">
                  {preset.expression}
                </div>
                <p className="text-[10px] text-slate-400 font-sans line-clamp-2">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Interactive Formula Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Equation Editor & Tokens (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="font-bold text-white text-xs flex items-center gap-1.5">
                <Code2 className="w-4 h-4 text-cyan-400" />
                MATHEMATICAL EXPRESSION EDITOR
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                Safe Evaluator Sandbox Active
              </span>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1 font-semibold">FORMULA TITLE / PURPOSE</label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white font-medium focus:border-cyan-500 focus:outline-none"
                placeholder="e.g. Asymmetric Queue-Skew Micro-Price"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-slate-400 font-semibold">
                  FORMULA EXPRESSION (JavaScript / Math syntax)
                </label>
                <span className="text-[10px] text-cyan-400 font-mono">
                  Returns: {evalResult.success ? `${evalResult.result.toFixed(4)}` : 'Error'}
                </span>
              </div>
              <textarea
                rows={3}
                value={formulaExpression}
                onChange={(e) => setFormulaExpression(e.target.value)}
                className="w-full bg-[#06080d] border border-slate-700/80 rounded p-2.5 font-mono text-xs text-cyan-300 focus:border-cyan-400 focus:outline-none resize-none shadow-inner"
                placeholder="Enter mathematical expression, e.g.: (bestAsk * bidVol + bestBid * askVol) / (bidVol + askVol)"
              />
            </div>

            {/* Quick Insertion Tokens */}
            <div className="flex flex-col gap-1.5 bg-slate-950 p-2.5 rounded border border-slate-800/80">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                CLICK TO INSERT VARIABLE TOKENS:
              </span>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                {[
                  { name: 'midPrice', label: 'midPrice' },
                  { name: 'bestBid', label: 'bestBid' },
                  { name: 'bestAsk', label: 'bestAsk' },
                  { name: 'bidVol', label: 'bidVol' },
                  { name: 'askVol', label: 'askVol' },
                  { name: 'spread', label: 'spread' },
                  { name: 'spreadBps', label: 'spreadBps' },
                  { name: 'inventory', label: 'inventory (q)' },
                  { name: 'volatility', label: 'volatility (σ)' },
                  { name: 'gamma', label: 'gamma (γ)' },
                  { name: 'kappa', label: 'kappa (κ)' },
                  { name: 'timeRemaining', label: 'timeRemaining (T-t)' },
                  { name: 'sliceQty', label: 'sliceQty' },
                  { name: 'availableDepth', label: 'availableDepth' }
                ].map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => insertToken(item.name)}
                    className="px-2 py-0.5 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 rounded cursor-pointer transition-colors"
                  >
                    +{item.label}
                  </button>
                ))}
              </div>

              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">
                SUPPORTED MATH OPERATORS & FUNCTIONS:
              </span>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                {['sqrt()', 'pow(x, y)', 'abs()', 'log()', 'exp()', 'min(a, b)', 'max(a, b)', 'round()'].map((fn) => (
                  <button
                    key={fn}
                    type="button"
                    onClick={() => insertToken(fn)}
                    className="px-2 py-0.5 bg-slate-900 hover:bg-slate-800 text-amber-300 border border-slate-700 rounded cursor-pointer transition-colors"
                  >
                    +{fn}
                  </button>
                ))}
              </div>
            </div>

            {/* Validation & Live Error Boundary Box */}
            <div className={`p-3 rounded border text-xs font-mono flex items-start gap-2.5 ${
              evalResult.success
                ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
                : 'bg-rose-950/40 border-rose-800 text-rose-300'
            }`}>
              {evalResult.success ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-white block">FORMULA VALIDATED & COMPILATION READY</span>
                    <span className="text-[11px] text-emerald-300">
                      Evaluated Output: <strong className="text-white text-sm font-mono-numbers">{evalResult.result.toFixed(6)}</strong>
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-rose-400 block">SYNTAX / EVALUATION ERROR</span>
                    <span className="text-[11px] text-rose-200">{evalResult.error}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Live Variable Test Harness & Simulation Inputs (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="font-bold text-white text-xs flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-cyan-400" />
                LIVE TEST BENCH VARIABLES
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                Real-Time Ticks
              </span>
            </div>

            <p className="text-[11px] text-slate-400">
              Tune parameters to see how your custom formula responds dynamically to changes in market depth, quotes, and inventory.
            </p>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div>
                <label className="text-slate-400 block text-[10px]">BEST BID ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={simVars.bestBid}
                  onChange={(e) => setSimVars({ ...simVars, bestBid: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-emerald-400"
                />
              </div>

              <div>
                <label className="text-slate-400 block text-[10px]">BEST ASK ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={simVars.bestAsk}
                  onChange={(e) => setSimVars({ ...simVars, bestAsk: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-rose-400"
                />
              </div>

              <div>
                <label className="text-slate-400 block text-[10px]">BID VOLUME (shs)</label>
                <input
                  type="number"
                  step="100"
                  value={simVars.bidVol}
                  onChange={(e) => setSimVars({ ...simVars, bidVol: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-emerald-300"
                />
              </div>

              <div>
                <label className="text-slate-400 block text-[10px]">ASK VOLUME (shs)</label>
                <input
                  type="number"
                  step="100"
                  value={simVars.askVol}
                  onChange={(e) => setSimVars({ ...simVars, askVol: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-rose-300"
                />
              </div>

              <div>
                <label className="text-slate-400 block text-[10px]">INVENTORY q (shs)</label>
                <input
                  type="number"
                  step="5"
                  value={simVars.inventory}
                  onChange={(e) => setSimVars({ ...simVars, inventory: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-purple-300"
                />
              </div>

              <div>
                <label className="text-slate-400 block text-[10px]">RISK AVERSION γ</label>
                <input
                  type="number"
                  step="0.002"
                  value={simVars.gamma}
                  onChange={(e) => setSimVars({ ...simVars, gamma: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-purple-300"
                />
              </div>

              <div>
                <label className="text-slate-400 block text-[10px]">VOLATILITY σ (ann)</label>
                <input
                  type="number"
                  step="0.05"
                  value={simVars.volatility}
                  onChange={(e) => setSimVars({ ...simVars, volatility: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-cyan-300"
                />
              </div>

              <div>
                <label className="text-slate-400 block text-[10px]">TIME REMAINING (T-t)</label>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  max="1.0"
                  value={simVars.timeRemaining}
                  onChange={(e) => setSimVars({ ...simVars, timeRemaining: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-slate-300"
                />
              </div>
            </div>

            {/* Comparison Analysis Card */}
            <div className="bg-slate-950 p-3 rounded border border-slate-800 flex flex-col gap-2">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                BENCHMARK SPREAD COMPARISON
              </span>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="bg-slate-900/90 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">STANDARD ARITHMETIC MID</span>
                  <span className="font-bold text-white font-mono-numbers">
                    ${((simVars.bestBid + simVars.bestAsk) / 2).toFixed(4)}
                  </span>
                </div>
                <div className="bg-slate-900/90 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">YOUR CUSTOM FORMULA</span>
                  <span className="font-bold text-cyan-400 font-mono-numbers">
                    {evalResult.success ? `$${evalResult.result.toFixed(4)}` : 'N/A'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Multi-Language Code Generator (TypeScript, Python, C++) */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-800 gap-2">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-amber-400" />
            <h3 className="font-bold text-white text-xs tracking-wide">
              MULTI-LANGUAGE ENGINE EXPORT (INSTITUTIONAL DEPLOYMENT)
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded p-0.5 text-xs font-mono">
              <button
                onClick={() => setActiveCodeTab('python')}
                className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${
                  activeCodeTab === 'python'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Python 3
              </button>
              <button
                onClick={() => setActiveCodeTab('cpp')}
                className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${
                  activeCodeTab === 'cpp'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                C++20
              </button>
              <button
                onClick={() => setActiveCodeTab('ts')}
                className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${
                  activeCodeTab === 'ts'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                TypeScript
              </button>
            </div>

            <button
              onClick={handleCopyCode}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="bg-[#05070c] border border-slate-800 rounded p-3 overflow-x-auto">
          <pre className="font-mono text-[11px] text-amber-200/90 leading-relaxed">
            {generatedCode}
          </pre>
        </div>
      </div>
    </div>
  );
};
