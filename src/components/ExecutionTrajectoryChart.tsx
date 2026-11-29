/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Activity, BarChart2, Crosshair, LineChart } from 'lucide-react';
import { ExecutionTrajectoryPoint, OrderSlice } from '../algo/types';

interface ExecutionTrajectoryChartProps {
  trajectory: ExecutionTrajectoryPoint[];
  slices: OrderSlice[];
  totalQty: number;
  strategyName: string;
}

export const ExecutionTrajectoryChart: React.FC<ExecutionTrajectoryChartProps> = ({
  trajectory,
  slices,
  totalQty,
  strategyName
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const filledSlices = slices.filter(s => s.status === 'FILLED');

  // Chart dimensions
  const width = 640;
  const height = 240;
  const padLeft = 55;
  const padRight = 20;
  const padTop = 25;
  const padBottom = 35;

  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  if (trajectory.length < 2) {
    return (
      <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-4 flex flex-col items-center justify-center h-64 text-slate-500 text-xs">
        <Activity className="w-8 h-8 mb-2 text-slate-600 animate-pulse" />
        <span>Awaiting algorithm deployment to render live execution trajectory...</span>
      </div>
    );
  }

  // Max volume for Y-axis scaling
  const maxY = Math.max(totalQty, 1);

  // Helper coordinate mapper
  const getX = (pt: ExecutionTrajectoryPoint) => {
    return padLeft + (pt.timePct / 100) * chartW;
  };

  const getY = (val: number) => {
    const clamped = Math.max(0, Math.min(val, maxY));
    return padTop + chartH - (clamped / maxY) * chartH;
  };

  // Build SVG path for benchmark schedule
  const benchmarkPath = trajectory.reduce((acc, pt, idx) => {
    const x = getX(pt);
    const y = getY(pt.benchmarkScheduleQty);
    return idx === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
  }, '');

  // Build SVG path for actual executed volume
  const actualPath = trajectory.reduce((acc, pt, idx) => {
    const x = getX(pt);
    const y = getY(pt.actualExecutedQty);
    return idx === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
  }, '');

  // Build area under actual executed volume
  const areaPath = `${actualPath} L ${getX(trajectory[trajectory.length - 1])} ${padTop + chartH} L ${getX(trajectory[0])} ${padTop + chartH} Z`;

  const hoveredPt = hoveredIndex !== null && trajectory[hoveredIndex] ? trajectory[hoveredIndex] : null;

  return (
    <div className="bg-[#0b0e17] border border-slate-800 rounded-lg p-3 text-xs flex flex-col">
      {/* Header & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 mb-2 border-b border-slate-800 gap-2">
        <div className="flex items-center gap-2">
          <LineChart className="w-4 h-4 text-cyan-400" />
          <h3 className="font-bold text-white text-xs tracking-wide">
            ALGORITHMIC EXECUTION TRAJECTORY
          </h3>
          <span className="text-[10px] text-slate-400 font-mono">({strategyName.toUpperCase()})</span>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-slate-500 border-t border-dashed border-slate-400" />
            <span className="text-slate-400">Benchmark Target</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-1 bg-cyan-400 rounded-sm" />
            <span className="text-cyan-300 font-semibold">Actual Filled</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-emerald-300">Slice Fills</span>
          </div>
        </div>
      </div>

      {/* Trajectory SVG */}
      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-56 select-none"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          <defs>
            <linearGradient id="execGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1.0].map((frac) => {
            const y = padTop + chartH * (1 - frac);
            const val = Math.round(maxY * frac);
            return (
              <g key={`y-grid-${frac}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#1e293b"
                  strokeWidth="1"
                  strokeDasharray={frac > 0 && frac < 1 ? '3 3' : 'none'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[9px]"
                >
                  {val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}
                </text>
              </g>
            );
          })}

          {/* Time Percentage X-axis labels */}
          {[0, 25, 50, 75, 100].map((pct) => {
            const x = padLeft + (pct / 100) * chartW;
            return (
              <g key={`x-grid-${pct}`}>
                <line
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={padTop + chartH}
                  stroke="#1e293b"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
                <text
                  x={x}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-500 font-mono text-[9px]"
                >
                  {pct}% T
                </text>
              </g>
            );
          })}

          {/* Area fill for executed volume */}
          <path d={areaPath} fill="url(#execGradient)" />

          {/* Benchmark Target Curve (dashed) */}
          <path
            d={benchmarkPath}
            fill="none"
            stroke="#64748b"
            strokeWidth="2"
            strokeDasharray="4 4"
          />

          {/* Actual Executed Curve */}
          <path
            d={actualPath}
            fill="none"
            stroke="#06b6d4"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Slice Fill Points */}
          {filledSlices.map((slice, idx) => {
            // Find corresponding point or estimate
            const progress = (slice.sliceIndex / (slice.totalSlices || 10)) * 100;
            const x = padLeft + (progress / 100) * chartW;
            // Cumulative volume at this slice
            const cumFilled = filledSlices.slice(0, idx + 1).reduce((sum, s) => sum + s.filledQuantity, 0);
            const y = getY(cumFilled);

            return (
              <circle
                key={slice.id}
                cx={x}
                cy={y}
                r="3.5"
                fill="#10b981"
                stroke="#022c22"
                strokeWidth="1.5"
                className="transition-transform hover:scale-150 cursor-pointer"
              >
                <title>
                  {`Slice #${slice.sliceIndex}: ${slice.filledQuantity.toLocaleString()} shares @ $${slice.executedPrice.toFixed(2)} (Slippage: ${slice.slippageBps} bps)`}
                </title>
              </circle>
            );
          })}

          {/* Interactive Hover crosshair */}
          {trajectory.map((pt, idx) => {
            const x = getX(pt);
            return (
              <rect
                key={`hit-${idx}`}
                x={x - (chartW / trajectory.length) / 2}
                y={padTop}
                width={chartW / trajectory.length}
                height={chartH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIndex(idx)}
              />
            );
          })}

          {hoveredPt && (
            <g>
              <line
                x1={getX(hoveredPt)}
                y1={padTop}
                x2={getX(hoveredPt)}
                y2={padTop + chartH}
                stroke="#38bdf8"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <circle
                cx={getX(hoveredPt)}
                cy={getY(hoveredPt.actualExecutedQty)}
                r="4.5"
                fill="#38bdf8"
                stroke="#080a0f"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>

        {/* Hover Tooltip Overlay */}
        {hoveredPt && (
          <div 
            className="absolute top-2 right-4 bg-slate-900/95 border border-slate-700 rounded p-2 text-[11px] font-mono pointer-events-none shadow-lg z-20"
          >
            <div className="text-cyan-400 font-bold mb-1">
              HORIZON: {hoveredPt.timePct.toFixed(0)}% ({hoveredPt.timeSec}s)
            </div>
            <div className="text-slate-300">
              FILLED: <span className="text-white font-bold">{Math.round(hoveredPt.actualExecutedQty).toLocaleString()}</span> shares
            </div>
            <div className="text-slate-400">
              TARGET: <span className="text-slate-200">{Math.round(hoveredPt.benchmarkScheduleQty).toLocaleString()}</span> shares
            </div>
            <div className="text-slate-400">
              PRICE: <span className="text-emerald-400 font-bold">${hoveredPt.currentPrice.toFixed(2)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
