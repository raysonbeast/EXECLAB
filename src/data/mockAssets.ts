/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TradableAsset } from '../algo/types';

export const TRADABLE_ASSETS: TradableAsset[] = [
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    assetClass: 'EQUITY',
    currentPrice: 138.45,
    tickSize: 0.01,
    avgDailyVolume: 48500000,
    intradayVolatility: 0.38,
    spreadBps: 1.8
  },
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    assetClass: 'EQUITY',
    currentPrice: 232.80,
    tickSize: 0.01,
    avgDailyVolume: 52000000,
    intradayVolatility: 0.22,
    spreadBps: 1.2
  },
  {
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    assetClass: 'EQUITY',
    currentPrice: 218.60,
    tickSize: 0.01,
    avgDailyVolume: 65000000,
    intradayVolatility: 0.46,
    spreadBps: 2.4
  },
  {
    symbol: 'SPY',
    name: 'SPDR S&P 500 ETF',
    assetClass: 'EQUITY',
    currentPrice: 582.40,
    tickSize: 0.01,
    avgDailyVolume: 72000000,
    intradayVolatility: 0.14,
    spreadBps: 0.6
  },
  {
    symbol: 'BTC/USD',
    name: 'Bitcoin / US Dollar',
    assetClass: 'CRYPTO',
    currentPrice: 68450.00,
    tickSize: 0.50,
    avgDailyVolume: 350000, // units
    intradayVolatility: 0.54,
    spreadBps: 0.9
  },
  {
    symbol: 'ETH/USD',
    name: 'Ethereum / US Dollar',
    assetClass: 'CRYPTO',
    currentPrice: 2645.20,
    tickSize: 0.10,
    avgDailyVolume: 1200000, // units
    intradayVolatility: 0.62,
    spreadBps: 1.5
  }
];

export const STRATEGY_DETAILS = {
  twap: {
    name: 'TWAP (Time-Weighted Average Price)',
    tagline: 'Linear time slicing with anti-detection randomization',
    description: 'Divides a high-volume block order evenly across pre-defined time buckets with customizable jitter. Minimizes single-slice footprint while executing steadily over the desired horizon.',
    bestFor: 'Assets with steady liquidity or when avoiding time-dependent market impact is primary.',
    math: 'S_i = \\frac{Q_{total}}{N} \\times (1 + \\epsilon_i), \\quad \\epsilon_i \\sim \\mathcal{U}(-\\delta, +\\delta)',
    riskFactor: 'Susceptible to adverse price drift in trending markets.'
  },
  vwap: {
    name: 'VWAP (Volume-Weighted Average Price)',
    tagline: 'Intraday volume curve matching (Open/Close smile)',
    description: 'Calculates scheduled slices based on historical intraday volume distributions (heavy open, quiet mid-day, high-volume close cross). Targets beating the market VWAP benchmark.',
    bestFor: 'Institutional benchmark mandates where minimizing deviation from market VWAP is measured for TCA.',
    math: 'S_i = Q_{total} \\times \\frac{V_{hist}(t_i)}{\\sum_{k} V_{hist}(t_k)}',
    riskFactor: 'Requires predictable volume patterns; sudden news shocks can cause deviations.'
  },
  pov: {
    name: 'POV (Percentage of Volume / Participate)',
    tagline: 'Dynamic volume tracking matching incoming tape speed',
    description: 'Participates inline with real-time market turnover (e.g. 15% of tape). Speeds up execution when market liquidity surges, slows down or pauses when liquidity dries up.',
    bestFor: 'Uncertain liquidity conditions where fixed time completion is less important than not dominating the tape.',
    math: 'S_t = \\min\\left(V_{mkt}(t) \\times \\frac{\\rho}{1 - \\rho}, \\; Q_{cap}\\right)',
    riskFactor: 'Unknown completion time if market trading activity collapses.'
  },
  'almgren-chriss': {
    name: 'Almgren-Chriss (Implementation Shortfall)',
    tagline: 'Optimal execution balancing market impact vs timing risk',
    description: 'The Nobel-adjacent quantitative standard for institutional trade liquidation. Uses a quadratic utility function to mathematically balance permanent/temporary market impact against the variance of price risk.',
    bestFor: 'Large block liquidations/acquisitions with high volatility or sensitive price drift.',
    math: 'n_j = \\frac{\\sinh(\\kappa (T - t_j))}{\\sinh(\\kappa T)} Q_0, \\quad \\kappa \\approx \\sqrt{\\frac{\\lambda \\sigma^2}{\\eta}}',
    riskFactor: 'Higher lambda front-loads orders and incurs greater initial market impact.'
  },
  iceberg: {
    name: 'Iceberg / Hidden Reserve',
    tagline: 'Only display small visible tip to suppress predatory sniffing',
    description: 'Submits only a modest visible clip (e.g., 200 - 500 shares) onto the exchange order book. When filled, the algorithmic reserve immediately replenishes another slice with randomized quantity.',
    bestFor: 'Limit order placement where showing full book depth would trigger quote fading or adverse selection.',
    math: 'Q_{visible} = Q_{tip} \\times (1 \\pm \\delta), \\quad Q_{hidden} = Q_{remaining} - Q_{visible}',
    riskFactor: 'Queuing priority latency on book replenishment.'
  },
  sniper: {
    name: 'Sniper / Liquidity Seeking',
    tagline: 'Passive dark pool stalking with opportunistic block sweeps',
    description: 'Rests passively in dark pools and internalizers without posting displayed quotes on lit books. When an inbound liquidity cluster or favorable cross appears, instantly fires aggressive market sweeps.',
    bestFor: 'Zero information leakage trading of sensitive multi-million dollar positions.',
    math: '\\text{Execute if } \\text{Depth}_{dark} \\ge \\theta \\; \\land \\; \\text{Spread} \\le \\epsilon_{max}',
    riskFactor: 'May experience lower fill rates if counterparty liquidity does not cross.'
  }
};
