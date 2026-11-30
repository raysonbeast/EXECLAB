/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  AlgoConfig, 
  AvellanedaStoikovQuotes, 
  Level2Quote, 
  OrderBook, 
  OrderSide, 
  OrderSlice, 
  StrategyType 
} from './types';

/**
 * Standard institutional intraday volume U-curve ("Volume Smile").
 * Trading volume is traditionally highest at market open (first 30-60 mins),
 * drops during mid-day lunch hours, and surges into the closing bell (last 30-45 mins).
 */
export function generateIntradayVolumeProfile(numBuckets: number): number[] {
  if (numBuckets <= 1) return [1.0];
  const weights: number[] = [];
  for (let i = 0; i < numBuckets; i++) {
    const x = i / (numBuckets - 1); // 0.0 to 1.0
    // Quadratic U-curve with open spike and close surge: 4*(x-0.5)^2 + 0.3
    const uCurve = 4 * Math.pow(x - 0.5, 2) + 0.35;
    // Morning open boost
    const openBoost = Math.exp(-x * 8) * 0.45;
    // Closing cross boost
    const closeBoost = Math.exp(-(1 - x) * 8) * 0.55;
    weights.push(uCurve + openBoost + closeBoost);
  }
  const total = weights.reduce((acc, w) => acc + w, 0);
  return weights.map(w => w / total);
}

/**
 * Calculates TWAP (Time-Weighted Average Price) scheduled slice sizes.
 * Slices total order volume evenly across time intervals with optional anti-detection jitter.
 */
export function calculateTwapSchedule(
  totalQty: number,
  numSlices: number,
  jitterPct: number = 0.1,
  randomFn: () => number = Math.random
): number[] {
  if (numSlices <= 0) return [];
  if (numSlices === 1) return [totalQty];

  const baseSlice = totalQty / numSlices;
  const rawSlices: number[] = [];

  for (let i = 0; i < numSlices; i++) {
    // Apply controlled random jitter around the base: [-jitterPct, +jitterPct]
    const jitter = (randomFn() * 2 - 1) * jitterPct;
    rawSlices.push(Math.max(1, Math.round(baseSlice * (1 + jitter))));
  }

  // Normalize so the sum strictly matches totalQty exactly
  const sum = rawSlices.reduce((a, b) => a + b, 0);
  let remaining = totalQty;
  const normalized = rawSlices.map((s, idx) => {
    if (idx === numSlices - 1) {
      return remaining;
    }
    const val = Math.max(1, Math.round((s / sum) * totalQty));
    remaining -= val;
    return val;
  });

  return normalized;
}

/**
 * Calculates VWAP (Volume-Weighted Average Price) scheduled slice sizes.
 * Allocates quantities proportional to historical intraday volume profile buckets.
 */
export function calculateVwapSchedule(
  totalQty: number,
  numSlices: number,
  jitterPct: number = 0.05,
  randomFn: () => number = Math.random
): number[] {
  if (numSlices <= 0) return [];
  if (numSlices === 1) return [totalQty];

  const volumeWeights = generateIntradayVolumeProfile(numSlices);
  let remaining = totalQty;
  const slices: number[] = [];

  for (let i = 0; i < numSlices; i++) {
    if (i === numSlices - 1) {
      slices.push(Math.max(1, remaining));
      break;
    }
    const weight = volumeWeights[i];
    const jitter = (randomFn() * 2 - 1) * jitterPct;
    const qty = Math.max(1, Math.round(totalQty * weight * (1 + jitter)));
    const actualQty = Math.min(qty, remaining - (numSlices - 1 - i));
    slices.push(actualQty);
    remaining -= actualQty;
  }

  return slices;
}

/**
 * Almgren-Chriss Optimal Execution Trajectory:
 * Formulates high-volume liquidation / acquisition by balancing market impact against timing risk.
 *
 * Trajectory: n_j = (sinh(kappa * (T - t_j)) / sinh(kappa * T)) * totalQty
 * where kappa = arcosh(0.5 * (tau^2 * lambda * sigma^2 / eta + 2)) / tau
 *
 * Higher lambda (risk aversion) -> executes faster up front to reduce volatility risk.
 * Lower lambda (risk neutral) -> flatter, closer to TWAP to minimize market impact.
 */
export function calculateAlmgrenChrissTrajectory(
  totalQty: number,
  numSteps: number,
  lambda: number = 1e-4, // Risk aversion parameter
  sigma: number = 0.30,  // Annualized asset volatility
  eta: number = 2.5e-6   // Temporary market impact coefficient
): number[] {
  if (numSteps <= 0) return [];
  if (numSteps === 1) return [totalQty];

  const T = 1.0; // Normalized horizon
  const tau = T / numSteps;
  
  // Daily sigma adjustment
  const sigmaDaily = sigma / Math.sqrt(252);
  const factor = (tau * tau * lambda * sigmaDaily * sigmaDaily) / eta;
  const kappa = Math.acosh(Math.max(1.00001, 0.5 * factor + 1)) / tau;

  const sinhKappaT = Math.sinh(kappa * T);
  const holdings: number[] = [];

  for (let j = 0; j <= numSteps; j++) {
    const t_j = j * tau;
    const remainingRatio = sinhKappaT > 1e-9 
      ? Math.sinh(kappa * (T - t_j)) / sinhKappaT 
      : (1 - t_j / T);
    holdings.push(Math.max(0, remainingRatio * totalQty));
  }

  // Derive slice quantities from differences in remaining holdings
  const slices: number[] = [];
  let remainingTotal = totalQty;
  for (let j = 0; j < numSteps; j++) {
    if (j === numSteps - 1) {
      slices.push(Math.max(1, remainingTotal));
      break;
    }
    const slice = Math.round(holdings[j] - holdings[j + 1]);
    const clampedSlice = Math.max(1, Math.min(slice, remainingTotal - (numSteps - 1 - j)));
    slices.push(clampedSlice);
    remainingTotal -= clampedSlice;
  }

  return slices;
}

/**
 * Calculates dynamic POV (Percentage of Volume) slice:
 * Given observed market volume in the last window, calculates our target slice
 * so that: algoVolume / (marketVolume + algoVolume) = povTargetRate.
 * i.e., algoVolume = marketVolume * (povTargetRate / (1 - povTargetRate)).
 */
export function calculatePovSlice(
  recentMarketVolume: number,
  povTargetRate: number,
  remainingOrderQty: number,
  maxCapPerSlice: number = 50000
): number {
  if (remainingOrderQty <= 0) return 0;
  const safeRate = Math.min(0.50, Math.max(0.01, povTargetRate));
  const rawTarget = Math.round(recentMarketVolume * (safeRate / (1 - safeRate)));
  const target = Math.max(10, Math.min(rawTarget, maxCapPerSlice, remainingOrderQty));
  return target;
}

/**
 * Equation 1: Micro-Price (Fair Value of the Order Book)
 * --------------------------------------------------------
 * Micro-price accounts for the first-order queue imbalance between top-of-book bid and ask sizes.
 * If bid volume (V_b) is much larger than ask volume (V_a), market buys are likely to deplete
 * the ask first, pulling the fair expected price closer to the ask price.
 * 
 * Formula:
 *   P_micro = (P_ask * V_bid + P_bid * V_ask) / (V_bid + V_ask)
 * 
 * Equivalent Imbalance Formulation:
 *   Let Imbalance I = (V_bid - V_ask) / (V_bid + V_ask) in [-1, +1]
 *   P_micro = P_mid + (I / 2) * (P_ask - P_bid)
 */
export function calculateMicroPrice(
  bestBid: number,
  bestAsk: number,
  bidSize: number,
  askSize: number
): number {
  const totalSize = bidSize + askSize;
  if (totalSize <= 0) return (bestBid + bestAsk) / 2;
  return (bestBid * askSize + bestAsk * bidSize) / totalSize;
}

export function calculateMicroPriceFromBook(book: OrderBook): number {
  if (!book.bids.length || !book.asks.length) return book.midPrice;
  return calculateMicroPrice(
    book.bids[0].price,
    book.asks[0].price,
    book.bids[0].size,
    book.asks[0].size
  );
}

/**
 * Equation 2: Weighted Mid-Price (Volume-Weighted Mid-Price)
 * -----------------------------------------------------------
 * Traditional Volume-Weighted Mid-Price (VWMP) weights each quote side by its own queue depth.
 * 
 * Top-of-Book Formula:
 *   P_wmid = (P_bid * V_bid + P_ask * V_ask) / (V_bid + V_ask)
 * 
 * Multi-Level Depth Formula:
 *   P_wmid(N) = sum_{i=1}^N (P_b,i * V_b,i + P_a,i * V_a,i) / sum_{i=1}^N (V_b,i + V_a,i)
 */
export function calculateWeightedMidPrice(
  bestBid: number,
  bestAsk: number,
  bidSize: number,
  askSize: number
): number {
  const totalSize = bidSize + askSize;
  if (totalSize <= 0) return (bestBid + bestAsk) / 2;
  return (bestBid * bidSize + bestAsk * askSize) / totalSize;
}

export function calculateMultiLevelWeightedMid(
  bids: Level2Quote[],
  asks: Level2Quote[],
  levels: number = 5
): number {
  const nBids = Math.min(levels, bids.length);
  const nAsks = Math.min(levels, asks.length);
  if (nBids === 0 || nAsks === 0) return 0;

  let notionalSum = 0;
  let totalVolume = 0;

  for (let i = 0; i < nBids; i++) {
    notionalSum += bids[i].price * bids[i].size;
    totalVolume += bids[i].size;
  }
  for (let i = 0; i < nAsks; i++) {
    notionalSum += asks[i].price * asks[i].size;
    totalVolume += asks[i].size;
  }

  return totalVolume > 0 ? notionalSum / totalVolume : (bids[0].price + asks[0].price) / 2;
}

/**
 * Equation 3: Avellaneda-Stoikov Framework (Inventory & Quote Sizing)
 * -------------------------------------------------------------------
 * Seminal High-Frequency Trading & Market Making model (Avellaneda & Stoikov, 2008).
 * Solves the stochastic optimal control problem for an agent quoting bids and asks
 * while managing inventory risk under an execution horizon T.
 * 
 * 1. Reservation (Indifference) Price:
 *    r(s, q, t) = s - q * gamma * sigma^2 * (T - t)
 *    where:
 *      s     = current mid price (or micro-price)
 *      q     = current inventory position (long > 0, short < 0)
 *      gamma = absolute risk aversion parameter (higher = faster inventory reduction)
 *      sigma = asset volatility (annualized or per-period)
 *      T - t = normalized remaining time horizon in [0, 1]
 * 
 *    Intuition:
 *      - If long (q > 0): r < s (trader discounts asset, wanting to sell aggressively)
 *      - If short (q < 0): r > s (trader values asset higher, willing to pay more to buy back)
 * 
 * 2. Optimal Bid and Ask Half-Spreads & Quotes:
 *    Optimal spread delta = gamma * sigma^2 * (T - t) + (2 / gamma) * ln(1 + gamma / kappa)
 *    Optimal Ask: r_a = r(s, q, t) + (1 / gamma) * ln(1 + gamma / kappa)
 *    Optimal Bid: r_b = r(s, q, t) - (1 / gamma) * ln(1 + gamma / kappa)
 *    where kappa is the order arrival intensity (liquidity density) parameter.
 * 
 * 3. Dynamic Quote Sizing:
 *    Size is scaled inversely with inventory: when long, ask size is boosted and bid size throttled.
 */
export function calculateAvellanedaStoikov(
  midPrice: number,
  inventory: number,
  sigma: number = 0.30,
  gamma: number = 0.01,
  kappa: number = 1.5,
  timeRemainingRatio: number = 1.0,
  baseSpreadDollars: number = 0.02
): AvellanedaStoikovQuotes {
  const safeTime = Math.max(0.01, Math.min(1.0, timeRemainingRatio));
  const safeGamma = Math.max(0.0001, gamma);
  const safeKappa = Math.max(0.01, kappa);
  const safeSigma = Math.max(0.01, sigma);

  // Reservation (Indifference) Price
  const inventoryPenalty = inventory * safeGamma * Math.pow(safeSigma, 2) * safeTime;
  const reservationPrice = midPrice - inventoryPenalty;

  // Optimal spread components
  const liquiditySpreadTerm = (2.0 / safeGamma) * Math.log(1.0 + safeGamma / safeKappa);
  const inventoryRiskSpreadTerm = safeGamma * Math.pow(safeSigma, 2) * safeTime;
  const optimalTotalSpread = Math.max(baseSpreadDollars, inventoryRiskSpreadTerm + liquiditySpreadTerm);
  const halfSpread = optimalTotalSpread / 2.0;

  const optimalBid = reservationPrice - halfSpread;
  const optimalAsk = reservationPrice + halfSpread;

  // Dynamic Quote Sizing (Base 1,000 shares skewed by inventory)
  const baseSize = 1000;
  const inventorySkewFactor = Math.tanh(inventory / 50.0); // smooth skew in [-1, +1]
  // If inventory > 0 (long), we want to SELL more: recommendedAskSize is larger, recommendedBidSize smaller
  const recommendedBidSize = Math.max(100, Math.round(baseSize * (1.0 - inventorySkewFactor * 0.75)));
  const recommendedAskSize = Math.max(100, Math.round(baseSize * (1.0 + inventorySkewFactor * 0.75)));

  const inventorySkewDollars = reservationPrice - midPrice;
  const inventorySkewBps = (inventorySkewDollars / midPrice) * 10000;

  return {
    reservationPrice: Number(reservationPrice.toFixed(4)),
    optimalBid: Number(optimalBid.toFixed(4)),
    optimalAsk: Number(optimalAsk.toFixed(4)),
    spread: Number(optimalTotalSpread.toFixed(4)),
    halfSpread: Number(halfSpread.toFixed(4)),
    inventorySkewDollars: Number(inventorySkewDollars.toFixed(4)),
    inventorySkewBps: Number(inventorySkewBps.toFixed(2)),
    recommendedBidSize,
    recommendedAskSize
  };
}

type FormulaToken =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' }
  | { type: 'comma' };

const MATH_CONSTANTS: Record<string, number> = {
  PI: Math.PI,
  E: Math.E
};

const MATH_FUNCTIONS: Record<string, { minArgs: number; maxArgs: number; fn: (...args: number[]) => number }> = {
  sqrt: { minArgs: 1, maxArgs: 1, fn: Math.sqrt },
  pow: { minArgs: 2, maxArgs: 2, fn: Math.pow },
  abs: { minArgs: 1, maxArgs: 1, fn: Math.abs },
  log: { minArgs: 1, maxArgs: 1, fn: Math.log },
  exp: { minArgs: 1, maxArgs: 1, fn: Math.exp },
  min: { minArgs: 1, maxArgs: 16, fn: Math.min },
  max: { minArgs: 1, maxArgs: 16, fn: Math.max },
  sin: { minArgs: 1, maxArgs: 1, fn: Math.sin },
  cos: { minArgs: 1, maxArgs: 1, fn: Math.cos },
  round: { minArgs: 1, maxArgs: 1, fn: Math.round },
  floor: { minArgs: 1, maxArgs: 1, fn: Math.floor },
  ceil: { minArgs: 1, maxArgs: 1, fn: Math.ceil }
};

function tokenizeFormula(input: string): FormulaToken[] {
  const tokens: FormulaToken[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }

    if (ch === '*' && input[i + 1] === '*') {
      tokens.push({ type: 'op', value: '**' });
      i += 2;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(input[i + 1] || ''))) {
      const rest = input.slice(i);
      const numMatch = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
      if (!numMatch) {
        throw new Error(`Unauthorized token detected: ${ch}`);
      }
      const numVal = Number(numMatch[0]);
      if (!Number.isFinite(numVal)) {
        throw new Error(`Invalid numeric literal: ${numMatch[0]}`);
      }
      tokens.push({ type: 'number', value: numVal });
      i += numMatch[0].length;
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      const rest = input.slice(i);
      const idMatch = rest.match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
      if (!idMatch) {
        throw new Error(`Unauthorized token detected: ${ch}`);
      }
      tokens.push({ type: 'ident', value: idMatch[0] });
      i += idMatch[0].length;
      continue;
    }

    throw new Error(`Unauthorized token detected: ${ch}`);
  }

  return tokens;
}

/**
 * Custom Mathematical Formula Evaluator
 * Safely parses and evaluates user-defined mathematical expressions using a strict
 * recursive-descent parser (no dynamic code execution / eval / Function).
 * Supports standard Math operations: sqrt, pow, abs, log, exp, min, max, sin, cos, round, floor, ceil.
 */
export function evaluateCustomFormula(
  expression: string,
  variables: Record<string, number>
): { result: number; success: boolean; error?: string } {
  try {
    const sanitized = expression.trim();
    if (!sanitized) {
      return { result: 0, success: false, error: 'Empty formula expression' };
    }
    if (sanitized.length > 500) {
      return { result: 0, success: false, error: 'Formula expression exceeds maximum length (500 chars)' };
    }

    const tokens = tokenizeFormula(sanitized);
    if (tokens.length === 0) {
      return { result: 0, success: false, error: 'Empty formula expression' };
    }

    let pos = 0;

    const peek = (): FormulaToken | undefined => tokens[pos];
    const consume = (): FormulaToken => tokens[pos++];

    const parseExpression = (): number => parseAddSub();

    const parseAddSub = (): number => {
      let left = parseMulDiv();
      while (true) {
        const tok = peek();
        if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
          consume();
          const right = parseMulDiv();
          left = tok.value === '+' ? left + right : left - right;
        } else {
          break;
        }
      }
      return left;
    };

    const parseMulDiv = (): number => {
      let left = parseUnary();
      while (true) {
        const tok = peek();
        if (tok?.type === 'op' && (tok.value === '*' || tok.value === '/' || tok.value === '%')) {
          consume();
          const right = parseUnary();
          if (tok.value === '*') left *= right;
          else if (tok.value === '/') left /= right;
          else left %= right;
        } else {
          break;
        }
      }
      return left;
    };

    const parseUnary = (): number => {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const val = parseUnary();
        return tok.value === '-' ? -val : val;
      }
      return parsePower();
    };

    const parsePower = (): number => {
      const base = parsePrimary();
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '**' || tok.value === '^')) {
        consume();
        const exp = parseUnary();
        return Math.pow(base, exp);
      }
      return base;
    };

    const parsePrimary = (): number => {
      const tok = peek();
      if (!tok) {
        throw new Error('Unexpected end of formula expression');
      }

      if (tok.type === 'number') {
        consume();
        return tok.value;
      }

      if (tok.type === 'paren' && tok.value === '(') {
        consume();
        const val = parseExpression();
        const closing = peek();
        if (closing?.type !== 'paren' || closing.value !== ')') {
          throw new Error('Missing closing parenthesis');
        }
        consume();
        return val;
      }

      if (tok.type === 'ident') {
        consume();
        const nextTok = peek();

        // Function call
        if (nextTok?.type === 'paren' && nextTok.value === '(') {
          const fnSpec = Object.prototype.hasOwnProperty.call(MATH_FUNCTIONS, tok.value)
            ? MATH_FUNCTIONS[tok.value]
            : undefined;
          if (!fnSpec) {
            throw new Error(`Unauthorized token detected: ${tok.value}`);
          }
          consume(); // '('
          const args: number[] = [];
          const maybeClose = peek();
          if (maybeClose?.type !== 'paren' || maybeClose.value !== ')') {
            while (true) {
              args.push(parseExpression());
              const sep = peek();
              if (sep?.type === 'comma') {
                consume();
                continue;
              }
              break;
            }
          }
          const closing = peek();
          if (closing?.type !== 'paren' || closing.value !== ')') {
            throw new Error(`Missing closing parenthesis in ${tok.value}()`);
          }
          consume();
          if (args.length < fnSpec.minArgs || args.length > fnSpec.maxArgs) {
            throw new Error(`Invalid argument count for ${tok.value}()`);
          }
          return fnSpec.fn(...args);
        }

        // Declared variable or constant
        if (Object.prototype.hasOwnProperty.call(variables, tok.value)) {
          const v = variables[tok.value];
          if (typeof v !== 'number' || !Number.isFinite(v)) {
            throw new Error(`Variable ${tok.value} is not a finite number`);
          }
          return v;
        }
        if (Object.prototype.hasOwnProperty.call(MATH_CONSTANTS, tok.value)) {
          return MATH_CONSTANTS[tok.value];
        }

        throw new Error(`Unauthorized token detected: ${tok.value}`);
      }

      throw new Error(`Unexpected syntax near token`);
    };

    const val = parseExpression();
    if (pos < tokens.length) {
      throw new Error('Unexpected trailing tokens in formula expression');
    }

    if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val)) {
      return { result: 0, success: false, error: 'Evaluation did not return a valid finite number' };
    }

    return { result: val, success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { result: 0, success: false, error: message };
  }
}


/**
 * Real-world market impact modeling:
 * Temporary impact (quadratic / square-root law): I_temp = gamma * sigma * sqrt(Q / ADV)
 * Permanent impact (linear): I_perm = alpha * (Q / ADV)
 * Also factors in order book depth consumption at the immediate price levels.
 */
export function calculateMarketImpact(
  sliceQty: number,
  availableDepthAtTopLevels: number,
  baseSpreadBps: number,
  urgency: 'PASSIVE' | 'NEUTRAL' | 'AGGRESSIVE' = 'NEUTRAL'
): { temporaryImpactBps: number; permanentImpactBps: number; totalSlippageBps: number } {
  const depthRatio = sliceQty / Math.max(100, availableDepthAtTopLevels);
  
  // Square-root law of market impact
  const sqrtImpact = Math.sqrt(Math.max(0.001, depthRatio)) * 4.2;

  const urgencyMultiplier = urgency === 'AGGRESSIVE' ? 1.6 : urgency === 'PASSIVE' ? 0.6 : 1.0;
  
  const temporaryImpactBps = Math.min(80, sqrtImpact * urgencyMultiplier + (baseSpreadBps * 0.4));
  const permanentImpactBps = Math.min(30, temporaryImpactBps * 0.35);
  const totalSlippageBps = temporaryImpactBps + permanentImpactBps * 0.5;

  return {
    temporaryImpactBps: Number(temporaryImpactBps.toFixed(2)),
    permanentImpactBps: Number(permanentImpactBps.toFixed(2)),
    totalSlippageBps: Number(totalSlippageBps.toFixed(2))
  };
}

/**
 * Evaluates Risk Management & Circuit Breakers:
 * - Max allowable slippage exceeded
 * - Spread blowout (market illiquidity during news/shock)
 * - Adverse price drift beyond limit collar
 */
export function evaluateCircuitBreakers(
  config: AlgoConfig,
  currentSpreadBps: number,
  currentPrice: number,
  arrivalPrice: number,
  lastSlippageBps: number
): { triggered: boolean; reason?: string } {
  // If master circuit breakers toggle is turned OFF, bypass all checks
  if (config.circuitBreakersEnabled === false) {
    return { triggered: false };
  }

  // Check spread blowout
  if (currentSpreadBps > config.maxSpreadBpsHalt) {
    return {
      triggered: true,
      reason: `Spread blown out to ${currentSpreadBps.toFixed(1)} bps (limit: ${config.maxSpreadBpsHalt} bps). Liquidity dried up.`
    };
  }

  // Check slippage threshold
  if (lastSlippageBps > config.maxSlippageBps) {
    return {
      triggered: true,
      reason: `Slippage on recent slice hit ${lastSlippageBps.toFixed(1)} bps (limit: ${config.maxSlippageBps} bps).`
    };
  }

  // Check limit price collar if set
  if (config.limitPrice) {
    if (config.side === 'BUY' && currentPrice > config.limitPrice) {
      return {
        triggered: true,
        reason: `Market price $${currentPrice.toFixed(2)} crossed above BUY limit collar $${config.limitPrice.toFixed(2)}.`
      };
    }
    if (config.side === 'SELL' && currentPrice < config.limitPrice) {
      return {
        triggered: true,
        reason: `Market price $${currentPrice.toFixed(2)} dropped below SELL limit collar $${config.limitPrice.toFixed(2)}.`
      };
    }
  }

  return { triggered: false };
}

/**
 * Evaluates Automated Sell / Exit Triggers (Bracket Orders):
 * Automatically fires an automated liquidation when:
 * 1. Take-Profit target reached (e.g. +2.0% profit)
 * 2. Stop-Loss safety threshold hit (e.g. -1.5% loss)
 */
export function checkAutoExitTriggers(
  side: OrderSide,
  unrealizedPnlPct: number,
  config: AlgoConfig
): { triggered: boolean; type?: 'TAKE_PROFIT' | 'STOP_LOSS'; reason?: string } {
  if (!config.autoExitEnabled) {
    return { triggered: false };
  }

  // Check Take Profit
  if (config.takeProfitPct !== undefined && unrealizedPnlPct >= config.takeProfitPct) {
    return {
      triggered: true,
      type: 'TAKE_PROFIT',
      reason: `Automated Take-Profit reached at +${unrealizedPnlPct.toFixed(2)}% (target: +${config.takeProfitPct.toFixed(1)}%). Auto-liquidation activated.`
    };
  }

  // Check Stop Loss
  if (config.stopLossPct !== undefined && unrealizedPnlPct <= config.stopLossPct) {
    return {
      triggered: true,
      type: 'STOP_LOSS',
      reason: `Automated Stop-Loss triggered at ${unrealizedPnlPct.toFixed(2)}% (limit: ${config.stopLossPct.toFixed(1)}%). Auto-liquidation activated.`
    };
  }

  return { triggered: false };
}

/**
 * Generates an institutional Level-2 Order Book around the current mid price.
 */
export function generateLevel2Book(midPrice: number, spreadBps: number, depthLevels: number = 8): OrderBook {
  const halfSpread = (midPrice * (spreadBps / 10000)) / 2;
  const bestBid = Number((midPrice - halfSpread).toFixed(2));
  const bestAsk = Number((midPrice + halfSpread).toFixed(2));

  const bids: Level2Quote[] = [];
  const asks: Level2Quote[] = [];

  let cumBid = 0;
  let cumAsk = 0;

  for (let i = 0; i < depthLevels; i++) {
    const tickStep = 0.05 * (i + 1);
    const bidPrice = Number((bestBid - (i * 0.05)).toFixed(2));
    const askPrice = Number((bestAsk + (i * 0.05)).toFixed(2));

    // Realistic liquidity distribution: deeper books hold larger size
    const bidSize = Math.round(500 + Math.random() * 2500 + i * 400);
    const askSize = Math.round(500 + Math.random() * 2500 + i * 400);

    cumBid += bidSize;
    cumAsk += askSize;

    bids.push({
      price: bidPrice,
      size: bidSize,
      orders: Math.max(1, Math.round(bidSize / 250)),
      cumSize: cumBid
    });

    asks.push({
      price: askPrice,
      size: askSize,
      orders: Math.max(1, Math.round(askSize / 250)),
      cumSize: cumAsk
    });
  }

  const microPrice = calculateMicroPrice(bestBid, bestAsk, bids[0].size, asks[0].size);
  const spreadDollars = Number((bestAsk - bestBid).toFixed(2));
  const calculatedSpreadBps = Number(((spreadDollars / midPrice) * 10000).toFixed(2));

  return {
    bids,
    asks,
    midPrice,
    microPrice: Number(microPrice.toFixed(2)),
    spreadDollars,
    spreadBps: calculatedSpreadBps,
    timestamp: Date.now()
  };
}

/**
 * Calculates TCA (Transaction Cost Analysis) Metrics
 */
export function calculateTCAMetrics(
  arrivalPrice: number,
  currentPrice: number,
  side: OrderSide,
  slices: OrderSlice[],
  marketVwap: number,
  totalQty: number
) {
  const executedSlices = slices.filter(s => s.status === 'FILLED');
  const executedQty = executedSlices.reduce((sum, s) => sum + s.filledQuantity, 0);

  if (executedQty === 0) {
    return {
      executedQuantity: 0,
      progressPct: 0,
      executedAvgPrice: arrivalPrice,
      marketVwap,
      executedVwap: arrivalPrice,
      vwapAlphaBps: 0,
      implementationShortfallDollars: 0,
      implementationShortfallBps: 0,
      totalSlippageDollars: 0,
      totalSlippageBps: 0,
      effectiveSpreadBps: 0,
      realizedMarketImpactBps: 0,
      unrealizedPnlDollars: 0,
      unrealizedPnlPct: 0,
      positionNotionalDollars: 0,
      algoSavingsDollars: 0
    };
  }

  const totalNotional = executedSlices.reduce((sum, s) => sum + s.filledQuantity * s.executedPrice, 0);
  const executedAvgPrice = totalNotional / executedQty;
  const executedVwap = executedAvgPrice;

  // Implementation Shortfall: Difference between executed notional and paper arrival notional
  // For BUY: (Executed Price - Arrival Price) * Quantity (positive is cost/slippage)
  // For SELL: (Arrival Price - Executed Price) * Quantity (positive is cost/slippage)
  const priceDiff = side === 'BUY' ? executedAvgPrice - arrivalPrice : arrivalPrice - executedAvgPrice;
  const implementationShortfallDollars = priceDiff * executedQty;
  const implementationShortfallBps = (priceDiff / arrivalPrice) * 10000;

  // VWAP Alpha (institutional benchmark comparison):
  // For BUY: (Market VWAP - Executed VWAP) / Market VWAP -> Positive is OUTPERFORMANCE (bought lower than market)
  // For SELL: (Executed VWAP - Market VWAP) / Market VWAP -> Positive is OUTPERFORMANCE (sold higher than market)
  const vwapDiff = side === 'BUY' ? marketVwap - executedVwap : executedVwap - marketVwap;
  const vwapAlphaBps = (vwapDiff / marketVwap) * 10000;

  const avgSlippageBps = executedSlices.reduce((sum, s) => sum + s.slippageBps * s.filledQuantity, 0) / executedQty;
  const totalSlippageDollars = (avgSlippageBps / 10000) * totalNotional;
  const avgImpactBps = executedSlices.reduce((sum, s) => sum + s.marketImpactBps * s.filledQuantity, 0) / executedQty;

  // Mark-to-Market P&L (Unrealized P&L on accumulated position)
  // For BUY: If market price rises above avg fill price -> PROFIT!
  // For SELL: If market price falls below avg fill price -> PROFIT!
  const pnlPerShare = side === 'BUY' ? currentPrice - executedAvgPrice : executedAvgPrice - currentPrice;
  const unrealizedPnlDollars = pnlPerShare * executedQty;
  const unrealizedPnlPct = (pnlPerShare / executedAvgPrice) * 100;
  const positionNotionalDollars = executedQty * currentPrice;

  // Algorithm Cost Savings vs Naive Single Block Market Order Dumping:
  // Naive 1-shot block execution typically suffers ~3x-5x the market impact of intelligent slicing
  const estimatedNaiveImpactBps = Math.min(85, avgSlippageBps * 3.4 + 12);
  const algoSavingsBps = Math.max(0, estimatedNaiveImpactBps - avgSlippageBps);
  const algoSavingsDollars = (algoSavingsBps / 10000) * totalNotional;

  return {
    executedQuantity: executedQty,
    progressPct: Math.min(100, (executedQty / totalQty) * 100),
    executedAvgPrice: Number(executedAvgPrice.toFixed(3)),
    marketVwap: Number(marketVwap.toFixed(3)),
    executedVwap: Number(executedVwap.toFixed(3)),
    vwapAlphaBps: Number(vwapAlphaBps.toFixed(2)),
    implementationShortfallDollars: Number(implementationShortfallDollars.toFixed(2)),
    implementationShortfallBps: Number(implementationShortfallBps.toFixed(2)),
    totalSlippageDollars: Number(totalSlippageDollars.toFixed(2)),
    totalSlippageBps: Number(avgSlippageBps.toFixed(2)),
    effectiveSpreadBps: Number((avgSlippageBps * 0.8).toFixed(2)),
    realizedMarketImpactBps: Number(avgImpactBps.toFixed(2)),
    unrealizedPnlDollars: Number(unrealizedPnlDollars.toFixed(2)),
    unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(2)),
    positionNotionalDollars: Number(positionNotionalDollars.toFixed(2)),
    algoSavingsDollars: Number(algoSavingsDollars.toFixed(2))
  };
}
