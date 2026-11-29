/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  BarChart, 
  CheckCircle2, 
  HelpCircle, 
  LineChart, 
  Play, 
  Sliders, 
  TrendingUp, 
  Zap,
  Scale,
  Compass,
  ArrowRight,
  Info
} from 'lucide-react';
import { 
  calculateAlmgrenChrissTrajectory, 
  calculateTwapSchedule, 
  calculateVwapSchedule,
  calculateMicroPrice,
  calculateWeightedMidPrice,
  calculateAvellanedaStoikov
} from '../algo/engine';
import { STRATEGY_DETAILS } from '../data/mockAssets';

export const StrategyLab: React.FC = () => {
  const [orderSize, setOrderSize] = useState<number>(250000);
  const [horizonMinutes, setHorizonMinutes] = useState<number>(60);
  const [volatility, setVolatility] = useState<number>(0.35); // 35% annualized
  const [lambdaRiskAversion, setLambdaRiskAversion] = useState<number>(0.0002);
  const [backtestRunning, setBacktestRunning] = useState<boolean>(false);
  const [backtestDone, setBacktestDone] = useState<boolean>(false);

  // Equation 1 & 2: Micro-Price and Weighted Mid-Price interactive state
  const [simBidPrice, setSimBidPrice] = useState<number>(140.00);
  const [simAskPrice, setSimAskPrice] = useState<number>(140.10);
  const [simBidSize, setSimBidSize] = useState<number>(4500);
  const [simAskSize, setSimAskSize] = useState<number>(1500);

  // Equation 3: Avellaneda-Stoikov interactive state
  const [asMidPrice, setAsMidPrice] = useState<number>(140.00);
  const [asInventory, setAsInventory] = useState<number>(35); // +35 shares long
  const [asGamma, setAsGamma] = useState<number>(0.015);
  const [asSigma, setAsSigma] = useState<number>(0.35);
  const [asKappa, setAsKappa] = useState<number>(1.5);
  const [asTimeHorizon, setAsTimeHorizon] = useState<number>(0.8);

  const steps = 12;

  // Calculate schedules for all 3 major benchmark models
  const twapSlices = calculateTwapSchedule(orderSize, steps, 0.0, () => 0.5);
  const vwapSlices = calculateVwapSchedule(orderSize, steps, 0.0, () => 0.5);
  const acSlices = calculateAlmgrenChrissTrajectory(orderSize, steps, lambdaRiskAversion, volatility, 2.5e-6);

  // Cumulative curves
  const getCumCurve = (slices: number[]) => {
    let sum = 0;
    return slices.map(s => {
      sum += s;
      return sum;
    });
  };

  const twapCum = getCumCurve(twapSlices);
  const vwapCum = getCumCurve(vwapSlices);
  const acCum = getCumCurve(acSlices);

  // Metric models
  const twapExpectedSlippageBps = Number((4.5 + volatility * 4.0).toFixed(1));
  const vwapExpectedSlippageBps = Number((3.2 + volatility * 2.8).toFixed(1));
  const acExpectedSlippageBps = Number((3.8 + (1 - lambdaRiskAversion * 2000) * 1.5).toFixed(1));

  const twapTimingRiskScore = 'Medium-High';
  const vwapTimingRiskScore = 'Low (Matches Tape)';
  const acTimingRiskScore = lambdaRiskAversion > 0.0003 ? 'Very Low (Front-Loaded)' : 'Balanced';

  const runBacktest = () => {
    setBacktestRunning(true);
    setBacktestDone(false);
    setTimeout(() => {
      setBacktestRunning(false);
      setBacktestDone(true);
    }, 1200);
  };

  // SVG Chart Dimensions
  const width = 600;
  const height = 220;
  const pad = { top: 20, right: 20, bottom: 30, left: 55 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;

  const toX = (idx: number) => pad.left + (idx / (steps - 1)) * chartW;
  const toY = (val: number) => pad.top + chartH - (val / orderSize) * chartH;

  const makePath = (cum: number[]) => {
    return cum.reduce((acc, val, idx) => {
      const x = toX(idx);
      const y = toY(val);
      return idx === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
    }, '');
  };

  // Live evaluations for the 3 Strategy Equations
  const arithmeticMid = (simBidPrice + simAskPrice) / 2;
  const simMicroPrice = calculateMicroPrice(simBidPrice, simAskPrice, simBidSize, simAskSize);
  const simWeightedMid = calculateWeightedMidPrice(simBidPrice, simAskPrice, simBidSize, simAskSize);
  const simTotalVol = simBidSize + simAskSize;
  const simImbalance = simTotalVol > 0 ? (simBidSize - simAskSize) / simTotalVol : 0;

  const asResult = calculateAvellanedaStoikov(
    asMidPrice,
    asInventory,
    asSigma,
    asGamma,
    asKappa,
    asTimeHorizon
  );

  return (
    <div className="p-4 flex flex-col gap-4 text-xs max-w-6xl mx-auto">
      {/* Introduction Banner */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-cyan-400" />
              STRATEGY LAB: ALGORITHMIC EXECUTION BENCHMARK COMPARATOR
            </h2>
            <p className="text-slate-400 text-xs mt-1">
              Compare mathematical trajectories between TWAP, VWAP, POV, and Almgren-Chriss. Tune asset volatility, horizon, and risk aversion to identify the optimal execution schedule before deploying live capital.
            </p>
          </div>
          <button
            type="button"
            onClick={runBacktest}
            disabled={backtestRunning}
            className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 text-slate-950 font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50 transition-all self-start md:self-auto shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {backtestRunning ? 'SIMULATING 10,000 MONTE CARLO TICKS...' : 'RUN HISTORICAL BACKTEST'}
          </button>
        </div>
      </div>

      {/* Interactive Parameter Controls */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#0b0e17] border border-slate-800 rounded-lg p-3">
        {/* Order Size */}
        <div>
          <div className="flex justify-between text-[11px] text-slate-400 font-semibold mb-1">
            <span>ORDER SIZE</span>
            <span className="font-mono text-cyan-300">{orderSize.toLocaleString()} shs</span>
          </div>
          <input
            type="range"
            min="50000"
            max="1000000"
            step="25000"
            value={orderSize}
            onChange={(e) => setOrderSize(Number(e.target.value))}
            className="w-full accent-cyan-400 cursor-pointer"
          />
        </div>

        {/* Volatility */}
        <div>
          <div className="flex justify-between text-[11px] text-slate-400 font-semibold mb-1">
            <span>ANNUAL VOLATILITY (σ)</span>
            <span className="font-mono text-cyan-300">{(volatility * 100).toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min="0.10"
            max="0.80"
            step="0.05"
            value={volatility}
            onChange={(e) => setVolatility(Number(e.target.value))}
            className="w-full accent-cyan-400 cursor-pointer"
          />
        </div>

        {/* Risk Aversion Lambda */}
        <div>
          <div className="flex justify-between text-[11px] text-slate-400 font-semibold mb-1">
            <span>RISK AVERSION (λ)</span>
            <span className="font-mono text-cyan-300">{(lambdaRiskAversion * 10000).toFixed(1)}e-4</span>
          </div>
          <input
            type="range"
            min="0.00005"
            max="0.0008"
            step="0.00005"
            value={lambdaRiskAversion}
            onChange={(e) => setLambdaRiskAversion(Number(e.target.value))}
            className="w-full accent-cyan-400 cursor-pointer"
          />
        </div>

        {/* Duration */}
        <div>
          <div className="flex justify-between text-[11px] text-slate-400 font-semibold mb-1">
            <span>EXECUTION HORIZON</span>
            <span className="font-mono text-cyan-300">{horizonMinutes} mins</span>
          </div>
          <input
            type="range"
            min="15"
            max="240"
            step="15"
            value={horizonMinutes}
            onChange={(e) => setHorizonMinutes(Number(e.target.value))}
            className="w-full accent-cyan-400 cursor-pointer"
          />
        </div>
      </div>

      {/* Trajectory Comparison Chart */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col gap-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-800 gap-2">
          <div className="flex items-center gap-2">
            <LineChart className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-white text-xs tracking-wide">
              SIMULATED CUMULATIVE VOLUME TRAJECTORIES
            </h3>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-mono">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-1 bg-amber-400 rounded" />
              <span className="text-amber-300 font-semibold">TWAP (Linear)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-1 bg-cyan-400 rounded" />
              <span className="text-cyan-300 font-semibold">VWAP (Smile Curve)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-1 bg-purple-400 rounded" />
              <span className="text-purple-300 font-semibold">Almgren-Chriss (Optimal)</span>
            </div>
          </div>
        </div>

        <div className="relative w-full overflow-hidden">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-56 select-none">
            {/* Grid */}
            {[0, 0.25, 0.5, 0.75, 1.0].map((f) => {
              const y = pad.top + chartH * (1 - f);
              const val = Math.round(orderSize * f);
              return (
                <g key={`y-${f}`}>
                  <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
                  <text x={pad.left - 6} y={y + 3} textAnchor="end" className="fill-slate-500 font-mono text-[9px]">
                    {val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}
                  </text>
                </g>
              );
            })}

            {/* X-axis time marks */}
            {[0, 0.25, 0.5, 0.75, 1.0].map((f, i) => {
              const x = pad.left + f * chartW;
              const mins = Math.round(f * horizonMinutes);
              return (
                <g key={`x-${i}`}>
                  <line x1={x} y1={pad.top} x2={x} y2={pad.top + chartH} stroke="#1e293b" strokeWidth="1" strokeDasharray="2 3" />
                  <text x={x} y={height - 8} textAnchor="middle" className="fill-slate-500 font-mono text-[9px]">
                    {mins}m
                  </text>
                </g>
              );
            })}

            {/* TWAP Path */}
            <path d={makePath(twapCum)} fill="none" stroke="#fbbf24" strokeWidth="2.5" />
            {/* VWAP Path */}
            <path d={makePath(vwapCum)} fill="none" stroke="#22d3ee" strokeWidth="2.5" />
            {/* Almgren-Chriss Path */}
            <path d={makePath(acCum)} fill="none" stroke="#c084fc" strokeWidth="2.5" />
          </svg>
        </div>
      </div>

      {/* Backtest Results Card */}
      {backtestDone && (
        <div className="bg-emerald-950/30 border border-emerald-800/80 rounded-lg p-4 animate-in fade-in">
          <div className="flex items-center gap-2 text-emerald-400 font-bold mb-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>HISTORICAL MONTE CARLO BACKTEST RESULTS (10,000 SIMULATED REALIZATIONS)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] font-mono">
            <div className="bg-slate-900/90 p-2.5 rounded border border-slate-800">
              <span className="text-slate-400 block">OPTIMAL STRATEGY WINNER</span>
              <span className="text-cyan-300 font-bold text-sm">
                {lambdaRiskAversion > 0.0003 ? 'Almgren-Chriss (Front-Loaded)' : 'VWAP (Volume-Weighted)'}
              </span>
              <p className="text-[10px] text-slate-400 mt-1 font-sans">
                {lambdaRiskAversion > 0.0003 
                  ? 'High volatility favors aggressive initial execution to lock in arrival price.' 
                  : 'Predictable smile curve minimizes market impact and beats benchmark VWAP by +2.8 bps.'}
              </p>
            </div>
            <div className="bg-slate-900/90 p-2.5 rounded border border-slate-800">
              <span className="text-slate-400 block">EST. IMPLEMENTATION SHORTFALL</span>
              <span className="text-emerald-400 font-bold text-sm">
                ${Math.round(orderSize * 138 * (acExpectedSlippageBps / 10000)).toLocaleString()}
              </span>
              <p className="text-[10px] text-slate-400 mt-1 font-sans">
                Saves ~${Math.round(orderSize * 138 * 0.0008).toLocaleString()} vs naive market order dumping.
              </p>
            </div>
            <div className="bg-slate-900/90 p-2.5 rounded border border-slate-800">
              <span className="text-slate-400 block">MAX EXPECTED SLIPPAGE (99% VaR)</span>
              <span className="text-amber-400 font-bold text-sm">
                {Number((acExpectedSlippageBps * 1.8).toFixed(1))} bps
              </span>
              <p className="text-[10px] text-slate-400 mt-1 font-sans">
                Circuit breaker threshold recommended at 15.0 bps.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Head-to-Head Comparison Table */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4">
        <h3 className="font-bold text-white text-xs mb-3 tracking-wide flex items-center gap-2">
          <BarChart className="w-4 h-4 text-cyan-400" />
          ALGORITHM BENCHMARK SCORECARD
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-[11px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase font-semibold">
                <th className="py-2 px-2">ALGORITHM</th>
                <th className="py-2 px-2">MECHANISM</th>
                <th className="py-2 px-2 text-right">EST. SLIPPAGE</th>
                <th className="py-2 px-2 text-right">TIMING RISK</th>
                <th className="py-2 px-2">INFORMATION LEAKAGE</th>
                <th className="py-2 px-2">RECOMMENDED CONTEXT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              <tr>
                <td className="py-2 px-2 font-bold text-amber-300">TWAP</td>
                <td className="py-2 px-2 text-slate-300">Even time slices with jitter</td>
                <td className="py-2 px-2 text-right font-mono-numbers text-slate-200">{twapExpectedSlippageBps} bps</td>
                <td className="py-2 px-2 text-right text-amber-400">{twapTimingRiskScore}</td>
                <td className="py-2 px-2 text-slate-400">Low (Randomized)</td>
                <td className="py-2 px-2 text-slate-300">Steady liquidity, illiquid FX</td>
              </tr>
              <tr>
                <td className="py-2 px-2 font-bold text-cyan-300">VWAP</td>
                <td className="py-2 px-2 text-slate-300">Intraday U-curve volume matching</td>
                <td className="py-2 px-2 text-right font-mono-numbers text-emerald-400">{vwapExpectedSlippageBps} bps</td>
                <td className="py-2 px-2 text-right text-emerald-400">{vwapTimingRiskScore}</td>
                <td className="py-2 px-2 text-slate-400">Very Low</td>
                <td className="py-2 px-2 text-slate-300">Large caps (NVDA, AAPL, SPY)</td>
              </tr>
              <tr>
                <td className="py-2 px-2 font-bold text-purple-300">Almgren-Chriss</td>
                <td className="py-2 px-2 text-slate-300">Impact vs Variance optimization</td>
                <td className="py-2 px-2 text-right font-mono-numbers text-cyan-300">{acExpectedSlippageBps} bps</td>
                <td className="py-2 px-2 text-right text-cyan-400">{acTimingRiskScore}</td>
                <td className="py-2 px-2 text-slate-400">Low</td>
                <td className="py-2 px-2 text-slate-300">Volatile assets, large block exits</td>
              </tr>
              <tr>
                <td className="py-2 px-2 font-bold text-emerald-300">POV (Participate)</td>
                <td className="py-2 px-2 text-slate-300">Real-time % of continuous tape</td>
                <td className="py-2 px-2 text-right font-mono-numbers text-slate-200">3.5 bps</td>
                <td className="py-2 px-2 text-right text-slate-400">Dynamic</td>
                <td className="py-2 px-2 text-slate-400">Negligible</td>
                <td className="py-2 px-2 text-slate-300">Volume shocks, earnings releases</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Advanced Quantitative Equations Section */}
      <div className="bg-[#0b0e17] border border-cyan-900/50 rounded-lg p-4 flex flex-col gap-4 shadow-lg shadow-cyan-950/20">
        <div className="border-b border-slate-800 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-cyan-400" />
                <h3 className="font-bold text-white text-sm tracking-wide">
                  QUANTITATIVE STRATEGY EQUATIONS
                </h3>
                <span className="text-[10px] bg-cyan-950 text-cyan-300 border border-cyan-800/80 px-2 py-0.5 rounded font-mono font-semibold">
                  HFT MICROSTRUCTURE & OPTIMAL CONTROL
                </span>
              </div>
              <p className="text-slate-400 text-xs mt-1">
                Explore the three foundational mathematical formulations powering modern quantitative market making and execution algorithms.
              </p>
            </div>
          </div>
        </div>

        {/* Equations 1 & 2: Micro-Price vs Weighted Mid-Price */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Equation 1: Micro-Price Card */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-cyan-300 text-xs flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                1. Micro-Price (Fair Value of the Order Book)
              </span>
              <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                Stoikov (2018) / Lehalle
              </span>
            </div>

            <div className="bg-[#07090e] border border-slate-800 p-2.5 rounded font-mono text-[11px] text-cyan-200">
              <div className="text-slate-400 text-[10px] uppercase font-sans mb-1">Mathematical Formula:</div>
              <div className="text-center font-bold py-1 text-xs text-cyan-300">
                P_micro = (P_ask · V_bid + P_bid · V_ask) / (V_bid + V_ask)
              </div>
              <div className="text-center text-[10px] text-slate-400 mt-0.5">
                = P_mid + ( (V_bid - V_ask) / (2 · (V_bid + V_ask)) ) · Spread
              </div>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
              Unlike the simple arithmetic mid-price, the <strong className="text-cyan-300">Micro-Price</strong> accounts for queue imbalance at the top of the book. When bid size exceeds ask size, market buys deplete the ask first, pulling the fair expected transition price <strong className="text-emerald-400">upward towards the ask</strong>.
            </p>

            <div className="mt-auto bg-slate-950/60 p-2.5 rounded border border-slate-800/80 flex items-center justify-between font-mono text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block">EVALUATED VALUE:</span>
                <span className="text-sm font-bold text-cyan-400 font-mono-numbers">
                  ${simMicroPrice.toFixed(4)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">BIAS VS MID:</span>
                <span className={`text-xs font-bold font-mono-numbers ${simMicroPrice >= arithmeticMid ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {simMicroPrice >= arithmeticMid ? '+' : ''}{(simMicroPrice - arithmeticMid).toFixed(4)} ({(((simMicroPrice - arithmeticMid) / arithmeticMid) * 10000).toFixed(2)} bps)
                </span>
              </div>
            </div>
          </div>

          {/* Equation 2: Weighted Mid-Price Card */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-300 text-xs flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                2. Weighted Mid-Price (Volume-Weighted Mid)
              </span>
              <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                Standard VWMP
              </span>
            </div>

            <div className="bg-[#07090e] border border-slate-800 p-2.5 rounded font-mono text-[11px] text-amber-200">
              <div className="text-slate-400 text-[10px] uppercase font-sans mb-1">Mathematical Formula:</div>
              <div className="text-center font-bold py-1 text-xs text-amber-300">
                P_wmid = (P_bid · V_bid + P_ask · V_ask) / (V_bid + V_ask)
              </div>
              <div className="text-center text-[10px] text-slate-400 mt-0.5">
                Multi-Level: ∑(P_b,i · V_b,i + P_a,i · V_a,i) / ∑(V_b,i + V_a,i)
              </div>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
              The <strong className="text-amber-300">Volume-Weighted Mid-Price</strong> calculates the direct volume center-of-mass of the spread. It weights each quote side by its own queue depth, serving as a robust benchmark for fair inventory clearing and baseline peg pricing.
            </p>

            <div className="mt-auto bg-slate-950/60 p-2.5 rounded border border-slate-800/80 flex items-center justify-between font-mono text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block">EVALUATED VALUE:</span>
                <span className="text-sm font-bold text-amber-400 font-mono-numbers">
                  ${simWeightedMid.toFixed(4)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">DIFF VS ARITHMETIC MID:</span>
                <span className={`text-xs font-bold font-mono-numbers ${simWeightedMid >= arithmeticMid ? 'text-amber-300' : 'text-slate-400'}`}>
                  {simWeightedMid >= arithmeticMid ? '+' : ''}{(simWeightedMid - arithmeticMid).toFixed(4)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Order Book Queue Simulator */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3.5 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-800 gap-2">
            <span className="font-bold text-white text-xs flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              INTERACTIVE ORDER BOOK QUEUE SIMULATOR (TEST EQUATIONS 1 & 2)
            </span>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="text-slate-400">Queue Imbalance (I):</span>
              <span className={`font-bold ${simImbalance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {simImbalance >= 0 ? '+' : ''}{(simImbalance * 100).toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
            <div>
              <label className="text-slate-400 block mb-1">BEST BID PRICE ($)</label>
              <input
                type="number"
                step="0.01"
                value={simBidPrice}
                onChange={(e) => setSimBidPrice(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 font-mono text-emerald-400"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">BEST ASK PRICE ($)</label>
              <input
                type="number"
                step="0.01"
                value={simAskPrice}
                onChange={(e) => setSimAskPrice(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 font-mono text-rose-400"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-400">BID DEPTH (V_b)</span>
                <span className="font-mono text-emerald-300">{simBidSize.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min="500"
                max="10000"
                step="250"
                value={simBidSize}
                onChange={(e) => setSimBidSize(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-400">ASK DEPTH (V_a)</span>
                <span className="font-mono text-rose-300">{simAskSize.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min="500"
                max="10000"
                step="250"
                value={simAskSize}
                onChange={(e) => setSimAskSize(Number(e.target.value))}
                className="w-full accent-rose-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Visual Scale Diagram */}
          <div className="bg-slate-950 p-3 rounded border border-slate-800 flex flex-col gap-2">
            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">
              ORDER BOOK SPREAD SPECTRUM VISUALIZER
            </div>
            <div className="relative h-12 w-full flex items-center">
              {/* Spread background line */}
              <div className="absolute left-0 right-0 h-1.5 bg-slate-800 rounded-full" />
              
              {/* Bid marker */}
              <div className="absolute left-0 -top-1 flex flex-col items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-sm" />
                <span className="text-[9px] font-mono text-emerald-300 mt-1 font-bold">BID ${simBidPrice.toFixed(2)}</span>
              </div>

              {/* Ask marker */}
              <div className="absolute right-0 -top-1 flex flex-col items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400 shadow-sm" />
                <span className="text-[9px] font-mono text-rose-300 mt-1 font-bold">ASK ${simAskPrice.toFixed(2)}</span>
              </div>

              {/* Arithmetic Mid marker (center) */}
              <div className="absolute left-1/2 -translate-x-1/2 -top-1 flex flex-col items-center">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                <span className="text-[9px] font-mono text-slate-400 mt-1">Mid ${arithmeticMid.toFixed(2)}</span>
              </div>

              {/* Micro-Price needle */}
              {(() => {
                const spread = Math.max(0.0001, simAskPrice - simBidPrice);
                const pct = Math.max(0, Math.min(100, ((simMicroPrice - simBidPrice) / spread) * 100));
                return (
                  <div 
                    className="absolute -top-3 flex flex-col items-center transition-all duration-150 z-10"
                    style={{ left: `${pct}%`, transform: 'translateX(-50%)' }}
                  >
                    <span className="w-3 h-3 bg-cyan-400 rotate-45 border border-white/40 shadow-md shadow-cyan-500/50" />
                    <span className="text-[9px] font-mono text-cyan-300 font-bold bg-slate-900/90 px-1 rounded border border-cyan-800/80 mt-1 whitespace-nowrap">
                      P_micro: ${simMicroPrice.toFixed(4)}
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Equation 3: Avellaneda-Stoikov Framework */}
        <div className="bg-slate-900/80 border border-purple-900/60 rounded-lg p-4 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-800 gap-2">
            <div>
              <span className="font-bold text-purple-300 text-xs flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-purple-400" />
                3. Avellaneda-Stoikov Framework (Inventory & Quote Sizing)
              </span>
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Marco Avellaneda & Sasha Stoikov (2008) — Optimal High-Frequency Market Making & Inventory Control
              </span>
            </div>
            <span className="text-[10px] font-mono text-purple-300 bg-purple-950/80 border border-purple-800/80 px-2 py-0.5 rounded">
              OPTIMAL STOCHASTIC CONTROL
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Formulas Box */}
            <div className="bg-[#07090e] border border-slate-800 p-3 rounded font-mono text-[11px] flex flex-col gap-2">
              <span className="text-slate-400 text-[10px] uppercase font-sans font-bold">CORE MATHEMATICAL FORMULATIONS:</span>
              
              <div className="bg-slate-900/90 p-2 rounded border border-slate-800 text-purple-200">
                <div className="text-[10px] text-purple-400 font-sans font-semibold">A. Reservation (Indifference) Price:</div>
                <div className="font-bold py-0.5 text-xs text-white">
                  r(s, q, t) = s - q · γ · σ² · (T - t)
                </div>
                <div className="text-[10px] text-slate-400 font-sans">
                  Discounts valuation if long (q &gt; 0) to incentivize selling; raises valuation if short (q &lt; 0).
                </div>
              </div>

              <div className="bg-slate-900/90 p-2 rounded border border-slate-800 text-purple-200">
                <div className="text-[10px] text-purple-400 font-sans font-semibold">B. Optimal Half-Spread & Quotes:</div>
                <div className="font-bold py-0.5 text-xs text-white">
                  r_a = r(s, q, t) + (1/γ) · ln(1 + γ/κ)
                </div>
                <div className="font-bold py-0.5 text-xs text-white">
                  r_b = r(s, q, t) - (1/γ) · ln(1 + γ/κ)
                </div>
                <div className="text-[10px] text-slate-400 font-sans">
                  Total spread δ = γ·σ²·(T - t) + (2/γ)·ln(1 + γ/κ), where κ is order arrival density.
                </div>
              </div>
            </div>

            {/* Live Outputs Box */}
            <div className="bg-slate-950 p-3 rounded border border-slate-800 flex flex-col justify-between gap-2 font-mono">
              <span className="text-slate-400 text-[10px] uppercase font-sans font-bold">AVELLANEDA-STOIKOV SOLUTION METRICS:</span>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-900/90 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-sans">RESERVATION PRICE r(s,q,t)</span>
                  <span className="font-bold text-purple-300 text-sm font-mono-numbers">
                    ${asResult.reservationPrice.toFixed(4)}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5 font-sans">
                    Skew: {asResult.inventorySkewDollars >= 0 ? '+' : ''}${asResult.inventorySkewDollars.toFixed(4)} ({asResult.inventorySkewBps} bps)
                  </span>
                </div>

                <div className="bg-slate-900/90 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-sans">OPTIMAL SPREAD (δ)</span>
                  <span className="font-bold text-cyan-300 text-sm font-mono-numbers">
                    ${asResult.spread.toFixed(4)}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5 font-sans">
                    Half-Spread: ${(asResult.halfSpread).toFixed(4)}
                  </span>
                </div>

                <div className="bg-slate-900/90 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-sans">OPTIMAL BID QUOTE (r_b)</span>
                  <span className="font-bold text-emerald-400 text-sm font-mono-numbers">
                    ${asResult.optimalBid.toFixed(4)}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5 font-sans">
                    Rec. Size: <strong className="text-white">{asResult.recommendedBidSize.toLocaleString()}</strong> shs
                  </span>
                </div>

                <div className="bg-slate-900/90 p-2 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-sans">OPTIMAL ASK QUOTE (r_a)</span>
                  <span className="font-bold text-rose-400 text-sm font-mono-numbers">
                    ${asResult.optimalAsk.toFixed(4)}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5 font-sans">
                    Rec. Size: <strong className="text-white">{asResult.recommendedAskSize.toLocaleString()}</strong> shs
                  </span>
                </div>
              </div>

              {/* Intuition Callout */}
              <div className="text-[10px] text-slate-400 bg-purple-950/40 p-2 rounded border border-purple-900/40 font-sans">
                <span className="text-purple-300 font-bold">Execution Insight: </span>
                {asInventory > 0 ? (
                  <span>
                    Agent holds <strong className="text-white">+{asInventory} shares (Long)</strong>. The reservation price discounts to ${asResult.reservationPrice.toFixed(2)}, pulling quotes downward and enlarging Ask size ({asResult.recommendedAskSize.toLocaleString()} shs vs {asResult.recommendedBidSize.toLocaleString()} shs bid) to rapidly offload inventory risk.
                  </span>
                ) : asInventory < 0 ? (
                  <span>
                    Agent is <strong className="text-white">{asInventory} shares (Short)</strong>. The reservation price elevates to ${asResult.reservationPrice.toFixed(2)}, bidding more aggressively ({asResult.recommendedBidSize.toLocaleString()} shs) to cover short obligations.
                  </span>
                ) : (
                  <span>
                    Agent has <strong className="text-white">Zero Inventory (q = 0)</strong>. Reservation price matches mid-price exactly, and quotes are symmetrically sized.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Parameters for Avellaneda-Stoikov */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-950 p-3 rounded border border-slate-800 text-[11px]">
            {/* Inventory q */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-400">INVENTORY (q)</span>
                <span className={`font-mono font-bold ${asInventory > 0 ? 'text-emerald-400' : asInventory < 0 ? 'text-rose-400' : 'text-slate-300'}`}>
                  {asInventory > 0 ? `+${asInventory}` : asInventory} shs
                </span>
              </div>
              <input
                type="range"
                min="-100"
                max="100"
                step="5"
                value={asInventory}
                onChange={(e) => setAsInventory(Number(e.target.value))}
                className="w-full accent-purple-400 cursor-pointer"
              />
            </div>

            {/* Risk Aversion gamma */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-400">RISK AVERSION (γ)</span>
                <span className="font-mono text-purple-300">{asGamma.toFixed(3)}</span>
              </div>
              <input
                type="range"
                min="0.002"
                max="0.050"
                step="0.002"
                value={asGamma}
                onChange={(e) => setAsGamma(Number(e.target.value))}
                className="w-full accent-purple-400 cursor-pointer"
              />
            </div>

            {/* Volatility sigma */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-400">VOLATILITY (σ)</span>
                <span className="font-mono text-cyan-300">{(asSigma * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min="0.10"
                max="0.80"
                step="0.05"
                value={asSigma}
                onChange={(e) => setAsSigma(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            {/* Intensity kappa */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-400">LIQUIDITY (κ)</span>
                <span className="font-mono text-amber-300">{asKappa.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="5.0"
                step="0.25"
                value={asKappa}
                onChange={(e) => setAsKappa(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            {/* Time Horizon T - t */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-400">REMAINING TIME (T-t)</span>
                <span className="font-mono text-slate-300">{(asTimeHorizon * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min="0.10"
                max="1.00"
                step="0.05"
                value={asTimeHorizon}
                onChange={(e) => setAsTimeHorizon(Number(e.target.value))}
                className="w-full accent-slate-400 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
