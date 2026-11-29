/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type StrategyType = 
  | 'twap'
  | 'vwap'
  | 'pov'
  | 'almgren-chriss'
  | 'iceberg'
  | 'sniper';

export type OrderSide = 'BUY' | 'SELL';

export type ExecutionStatus = 
  | 'IDLE' 
  | 'RUNNING' 
  | 'PAUSED' 
  | 'HALTED_CIRCUIT_BREAKER' 
  | 'COMPLETED' 
  | 'CANCELED';

export type VenueRouting = 
  | 'SMART_SOR' 
  | 'DARK_POOL' 
  | 'LIT_PRIMARY' 
  | 'INTERNALIZER';

export interface TradableAsset {
  symbol: string;
  name: string;
  assetClass: 'EQUITY' | 'CRYPTO' | 'FX' | 'ETF';
  currentPrice: number;
  tickSize: number;
  avgDailyVolume: number;
  intradayVolatility: number; // annualized or daily sigma
  spreadBps: number;
}

export interface AlgoConfig {
  symbol: string;
  side: OrderSide;
  strategy: StrategyType;
  totalQuantity: number;
  durationSeconds: number;
  sliceIntervalSeconds: number;
  limitPrice?: number;
  povTargetRate: number; // e.g. 0.15 for 15% POV
  jitterPct: number; // 0 - 30% randomization to prevent predatory frontrunning
  riskAversionLambda: number; // 1e-6 to 1e-3 for Almgren-Chriss
  icebergDisplayQty: number; // visible tip
  venue: VenueRouting;
  maxSlippageBps: number; // circuit breaker threshold
  maxSpreadBpsHalt: number; // circuit breaker threshold
  urgency: 'PASSIVE' | 'NEUTRAL' | 'AGGRESSIVE';
  circuitBreakersEnabled: boolean; // Master toggle to turn off/on all circuit breakers
  // Automated Sell / Exit Rules
  autoExitEnabled: boolean;
  takeProfitPct?: number; // e.g., +2.0%
  stopLossPct?: number; // e.g., -1.5%
  autoExitStrategy?: StrategyType;
}

export interface OrderSlice {
  id: string;
  sliceIndex: number;
  totalSlices: number;
  scheduledTime: number; // relative second or epoch ms
  quantity: number;
  filledQuantity: number;
  targetPrice: number;
  executedPrice: number;
  slippageBps: number;
  marketImpactBps: number;
  venue: VenueRouting;
  status: 'PENDING' | 'EXECUTING' | 'FILLED' | 'SKIPPED' | 'CANCELED';
  timestamp: string;
  notes?: string;
  currentPnlDollars?: number;
  currentPnlPct?: number;
}

export interface Level2Quote {
  price: number;
  size: number;
  orders: number;
  cumSize: number;
}

export interface OrderBook {
  bids: Level2Quote[];
  asks: Level2Quote[];
  midPrice: number;
  microPrice: number;
  spreadDollars: number;
  spreadBps: number;
  timestamp: number;
}

export interface ExecutionMetrics {
  arrivalPrice: number;
  currentPrice: number;
  executedQuantity: number;
  totalQuantity: number;
  progressPct: number;
  executedAvgPrice: number;
  marketVwap: number;
  executedVwap: number;
  vwapAlphaBps: number; // Positive = beat market VWAP
  implementationShortfallDollars: number;
  implementationShortfallBps: number;
  totalSlippageDollars: number;
  totalSlippageBps: number;
  effectiveSpreadBps: number;
  realizedMarketImpactBps: number;
  fillCount: number;
  avgFillLatencyMs: number;
  circuitBreakerTriggered: boolean;
  circuitBreakerReason?: string;
  // Mark-to-Market P&L
  unrealizedPnlDollars: number;
  unrealizedPnlPct: number;
  positionNotionalDollars: number;
  algoSavingsDollars: number; // $ saved vs naive immediate block dumping
}

export interface MarketTick {
  time: number;
  price: number;
  volume: number;
  side: OrderSide;
  isAlgoFill: boolean;
}

export interface ExecutionTrajectoryPoint {
  timePct: number; // 0 to 100%
  timeSec: number;
  benchmarkScheduleQty: number;
  actualExecutedQty: number;
  marketCumulativeVolume: number;
  currentPrice: number;
}

export interface AvellanedaStoikovQuotes {
  reservationPrice: number;
  optimalBid: number;
  optimalAsk: number;
  spread: number;
  halfSpread: number;
  inventorySkewDollars: number;
  inventorySkewBps: number;
  recommendedBidSize: number;
  recommendedAskSize: number;
}

export interface CustomFormulaDefinition {
  id: string;
  name: string;
  category: 'FAIR_VALUE' | 'INVENTORY_SKEW' | 'SCHEDULE_SLICING' | 'MARKET_IMPACT' | 'ALPHA_SIGNAL';
  formulaExpression: string; // JavaScript mathematical expression
  description: string;
  latexDisplay: string;
  outputUnit: string;
  variables: { name: string; description: string; defaultValue: number }[];
}

