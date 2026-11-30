/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateIntradayVolumeProfile,
  calculateTwapSchedule,
  calculateVwapSchedule,
  calculateAlmgrenChrissTrajectory,
  calculatePovSlice,
  calculateMicroPrice,
  calculateWeightedMidPrice,
  calculateMultiLevelWeightedMid,
  calculateAvellanedaStoikov,
  evaluateCustomFormula,
  calculateMarketImpact,
  evaluateCircuitBreakers,
  calculateTCAMetrics,
  checkAutoExitTriggers
} from './engine';
import { AlgoConfig, OrderSlice } from './types';

test('generateIntradayVolumeProfile produces a normalized U-shaped curve', () => {
  const profile = generateIntradayVolumeProfile(10);
  assert.equal(profile.length, 10);
  
  // Weights must sum to 1.0 (within floating point precision)
  const sum = profile.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1.0) < 1e-6, `Sum was ${sum}, expected ~1.0`);

  // U-curve property: morning (index 0) and evening (index 9) must exceed mid-day (index 4 or 5)
  assert.ok(profile[0] > profile[4], 'Morning bucket should have higher volume than lunch hour');
  assert.ok(profile[9] > profile[4], 'Close bucket should have higher volume than lunch hour');
});

test('calculateTwapSchedule conserves exact total quantity across slices', () => {
  const totalQty = 100000;
  const numSlices = 12;
  const slices = calculateTwapSchedule(totalQty, numSlices, 0.15, () => 0.5);

  assert.equal(slices.length, numSlices);
  const sum = slices.reduce((a, b) => a + b, 0);
  assert.equal(sum, totalQty, 'TWAP slices must sum to exactly total quantity');
  
  // Every slice must be positive
  for (const s of slices) {
    assert.ok(s > 0, 'Every slice should be positive');
  }
});

test('calculateVwapSchedule allocates higher volume at open and close', () => {
  const totalQty = 250000;
  const numSlices = 10;
  const slices = calculateVwapSchedule(totalQty, numSlices, 0, () => 0.5);

  assert.equal(slices.length, numSlices);
  const sum = slices.reduce((a, b) => a + b, 0);
  assert.equal(sum, totalQty, 'VWAP slices must sum to exact total quantity');

  // Open & Close slices should exceed mid-day slice
  assert.ok(slices[0] > slices[4], 'Open slice volume should exceed mid-day');
  assert.ok(slices[9] > slices[4], 'Close slice volume should exceed mid-day');
});

test('calculateAlmgrenChrissTrajectory fronts volume when risk aversion lambda is high', () => {
  const totalQty = 500000;
  const numSteps = 8;

  // High risk aversion: urgent execution to reduce timing risk
  const urgentSlices = calculateAlmgrenChrissTrajectory(totalQty, numSteps, 1e-2, 0.40, 2e-6);
  assert.equal(urgentSlices.length, numSteps);
  const urgentSum = urgentSlices.reduce((a, b) => a + b, 0);
  assert.equal(urgentSum, totalQty, 'Almgren-Chriss slices must sum to totalQty');

  // First slice should be substantially larger than the last slice under high risk aversion
  assert.ok(urgentSlices[0] > urgentSlices[numSteps - 1], 'Front-loaded execution under high lambda');
});

test('calculatePovSlice targets correct percentage of incoming market volume', () => {
  const recentMarketVolume = 20000;
  const povRate = 0.20; // 20%
  const remaining = 100000;

  // If market vol = 20,000, 20% POV means algoVol / (20,000 + algoVol) = 0.20
  // algoVol = 20,000 * (0.2 / 0.8) = 5,000
  const slice = calculatePovSlice(recentMarketVolume, povRate, remaining, 50000);
  assert.equal(slice, 5000);

  // If remaining is smaller, clamp to remaining
  const cappedSlice = calculatePovSlice(recentMarketVolume, povRate, 3200, 50000);
  assert.equal(cappedSlice, 3200);
});

test('calculateMicroPrice weights best prices by opposite side depth', () => {
  const bid = 100.00;
  const ask = 100.10;
  
  // Equal size -> mid price 100.05
  const mid = calculateMicroPrice(bid, ask, 1000, 1000);
  assert.equal(mid, 100.05);

  // High bid pressure (large bid size, small ask size) -> price is pulled toward ask
  const askBiased = calculateMicroPrice(bid, ask, 9000, 1000);
  assert.ok(askBiased > 100.08, 'Heavy bid size should pull micro-price toward ask');
});

test('calculateMarketImpact accounts for slice size, spread, and urgency', () => {
  const passive = calculateMarketImpact(5000, 20000, 2.5, 'PASSIVE');
  const aggressive = calculateMarketImpact(5000, 20000, 2.5, 'AGGRESSIVE');

  assert.ok(aggressive.totalSlippageBps > passive.totalSlippageBps, 'Aggressive urgency causes higher slippage');
  assert.ok(passive.temporaryImpactBps > 0, 'Must estimate temporary impact');
  assert.ok(passive.permanentImpactBps > 0, 'Must estimate permanent impact');
});

test('evaluateCircuitBreakers catches spread blowout, slippage limit, and price collar', () => {
  const config: AlgoConfig = {
    symbol: 'NVDA',
    side: 'BUY',
    strategy: 'vwap',
    totalQuantity: 100000,
    durationSeconds: 3600,
    sliceIntervalSeconds: 30,
    limitPrice: 150.00,
    povTargetRate: 0.15,
    jitterPct: 0.1,
    riskAversionLambda: 1e-4,
    icebergDisplayQty: 500,
    venue: 'SMART_SOR',
    maxSlippageBps: 15.0,
    maxSpreadBpsHalt: 10.0,
    urgency: 'NEUTRAL',
    circuitBreakersEnabled: true,
    autoExitEnabled: false
  };

  // Normal conditions
  const normal = evaluateCircuitBreakers(config, 2.5, 145.0, 144.5, 4.0);
  assert.equal(normal.triggered, false);

  // Spread blowout
  const spreadHalt = evaluateCircuitBreakers(config, 14.2, 145.0, 144.5, 4.0);
  assert.equal(spreadHalt.triggered, true);
  assert.ok(spreadHalt.reason?.includes('Spread blown out'));

  // Slippage exceed
  const slippageHalt = evaluateCircuitBreakers(config, 3.0, 145.0, 144.5, 19.5);
  assert.equal(slippageHalt.triggered, true);
  assert.ok(slippageHalt.reason?.includes('Slippage'));

  // BUY price collar exceeded
  const collarHalt = evaluateCircuitBreakers(config, 3.0, 151.20, 144.5, 4.0);
  assert.equal(collarHalt.triggered, true);
  assert.ok(collarHalt.reason?.includes('BUY limit collar'));

  // When circuit breakers are turned OFF completely
  const disabledConfig = { ...config, circuitBreakersEnabled: false };
  const bypass = evaluateCircuitBreakers(disabledConfig, 30.0, 160.0, 144.5, 50.0);
  assert.equal(bypass.triggered, false, 'Should bypass all circuit breakers when turned OFF');
});

test('calculateTCAMetrics calculates implementation shortfall and VWAP alpha correctly', () => {
  const arrivalPrice = 100.00;
  const currentPrice = 100.50;
  const marketVwap = 100.40;

  const sampleSlices: OrderSlice[] = [
    {
      id: 'slice-1',
      sliceIndex: 1,
      totalSlices: 2,
      scheduledTime: 0,
      quantity: 5000,
      filledQuantity: 5000,
      targetPrice: 100.00,
      executedPrice: 100.10,
      slippageBps: 10,
      marketImpactBps: 4,
      venue: 'SMART_SOR',
      status: 'FILLED',
      timestamp: '10:00:01'
    },
    {
      id: 'slice-2',
      sliceIndex: 2,
      totalSlices: 2,
      scheduledTime: 10,
      quantity: 5000,
      filledQuantity: 5000,
      targetPrice: 100.20,
      executedPrice: 100.30,
      slippageBps: 12,
      marketImpactBps: 5,
      venue: 'SMART_SOR',
      status: 'FILLED',
      timestamp: '10:00:11'
    }
  ];

  const tca = calculateTCAMetrics(arrivalPrice, currentPrice, 'BUY', sampleSlices, marketVwap, 10000);
  
  assert.equal(tca.executedQuantity, 10000);
  assert.equal(tca.progressPct, 100);
  assert.equal(tca.executedAvgPrice, 100.20);
  
  // For BUY: Executed Avg (100.20) < Market VWAP (100.40) -> Positive VWAP Alpha!
  assert.ok(tca.vwapAlphaBps > 0, 'Should have positive alpha when executed lower than market VWAP');
  
  // Implementation shortfall: (100.20 - 100.00) * 10000 = $2000
  assert.equal(tca.implementationShortfallDollars, 2000);

  // Mark-to-market P&L for BUY:
  // Executed avg: 100.20, Current price: 100.50
  // PnL = (100.50 - 100.20) * 10000 = $3000 profit
  assert.equal(tca.unrealizedPnlDollars, 3000);
  assert.ok(tca.unrealizedPnlPct > 0, 'PnL % should be positive when current > avg buy price');
  assert.ok(tca.algoSavingsDollars > 0, 'Algo savings should be positive');
});

test('calculateTCAMetrics calculates Mark-to-Market P&L correctly for SELL side', () => {
  const arrivalPrice = 100.00;
  const currentPrice = 98.00; // Price fell after selling -> PROFIT!
  const marketVwap = 99.00;

  const sampleSlices: OrderSlice[] = [
    {
      id: 'slice-s1',
      sliceIndex: 1,
      totalSlices: 1,
      scheduledTime: 0,
      quantity: 5000,
      filledQuantity: 5000,
      targetPrice: 100.00,
      executedPrice: 99.50,
      slippageBps: 5,
      marketImpactBps: 2,
      venue: 'SMART_SOR',
      status: 'FILLED',
      timestamp: '10:00:00'
    }
  ];

  const tca = calculateTCAMetrics(arrivalPrice, currentPrice, 'SELL', sampleSlices, marketVwap, 5000);
  
  // For SELL: Sold at 99.50, current price is 98.00
  // Profit = (99.50 - 98.00) * 5000 = $7500
  assert.equal(tca.unrealizedPnlDollars, 7500);
  assert.ok(tca.unrealizedPnlPct > 0, 'Short / liquidation PnL should be positive when current < avg sell price');
});

test('checkAutoExitTriggers correctly identifies take-profit and stop-loss conditions', () => {
  const baseConfig: AlgoConfig = {
    symbol: 'NVDA',
    side: 'BUY',
    strategy: 'vwap',
    totalQuantity: 100000,
    durationSeconds: 180,
    sliceIntervalSeconds: 5,
    povTargetRate: 0.15,
    jitterPct: 0.1,
    riskAversionLambda: 0.0002,
    icebergDisplayQty: 500,
    venue: 'SMART_SOR',
    maxSlippageBps: 15.0,
    maxSpreadBpsHalt: 10.0,
    urgency: 'NEUTRAL',
    circuitBreakersEnabled: true,
    autoExitEnabled: true,
    takeProfitPct: 2.0,
    stopLossPct: -1.5
  };

  // Normal in-flight state
  const normal = checkAutoExitTriggers('BUY', 0.8, baseConfig);
  assert.equal(normal.triggered, false);

  // Take-profit triggered
  const tp = checkAutoExitTriggers('BUY', 2.3, baseConfig);
  assert.equal(tp.triggered, true);
  assert.equal(tp.type, 'TAKE_PROFIT');

  // Stop-loss triggered
  const sl = checkAutoExitTriggers('BUY', -1.8, baseConfig);
  assert.equal(sl.triggered, true);
  assert.equal(sl.type, 'STOP_LOSS');

  // When autoExitEnabled is false, triggers must not fire
  const disabled = checkAutoExitTriggers('BUY', 3.5, { ...baseConfig, autoExitEnabled: false });
  assert.equal(disabled.triggered, false);
});

test('calculateWeightedMidPrice weights quotes by their own depth', () => {
  const bid = 140.00;
  const ask = 140.10;
  
  // Equal sizes -> 140.05
  const eq = calculateWeightedMidPrice(bid, ask, 1000, 1000);
  assert.equal(eq, 140.05);

  // Bid volume 3x ask volume: (140.00 * 3000 + 140.10 * 1000) / 4000 = 140.025
  const wmid = calculateWeightedMidPrice(bid, ask, 3000, 1000);
  assert.equal(Number(wmid.toFixed(4)), 140.0250);
});

test('calculateMultiLevelWeightedMid calculates volume-weighted center across tiers', () => {
  const bids = [
    { price: 100.0, size: 500, orders: 1, cumSize: 500 },
    { price: 99.9, size: 1000, orders: 2, cumSize: 1500 }
  ];
  const asks = [
    { price: 100.1, size: 500, orders: 1, cumSize: 500 },
    { price: 100.2, size: 1000, orders: 2, cumSize: 1500 }
  ];

  const mwmid = calculateMultiLevelWeightedMid(bids, asks, 2);
  assert.ok(mwmid > 99.9 && mwmid < 100.2, 'Must sit within order book range');
  assert.equal(Number(mwmid.toFixed(2)), 100.05);
});

test('calculateAvellanedaStoikov adjusts reservation price and quotes dynamically by inventory', () => {
  const mid = 150.00;
  const sigma = 0.30;
  const gamma = 0.01;
  const kappa = 1.5;

  // Zero inventory: reservation price == mid price
  const zeroInv = calculateAvellanedaStoikov(mid, 0, sigma, gamma, kappa, 1.0);
  assert.equal(zeroInv.reservationPrice, 150.00);
  assert.equal(zeroInv.inventorySkewDollars, 0.0);
  assert.equal(zeroInv.recommendedBidSize, zeroInv.recommendedAskSize);

  // Long inventory (+50 shares): reservation price must be strictly BELOW mid
  const longInv = calculateAvellanedaStoikov(mid, 50, sigma, gamma, kappa, 1.0);
  assert.ok(longInv.reservationPrice < mid, 'Long inventory must discount reservation price to sell');
  assert.ok(longInv.recommendedAskSize > longInv.recommendedBidSize, 'Must quote larger ask to offload long inventory');

  // Short inventory (-50 shares): reservation price must be strictly ABOVE mid
  const shortInv = calculateAvellanedaStoikov(mid, -50, sigma, gamma, kappa, 1.0);
  assert.ok(shortInv.reservationPrice > mid, 'Short inventory must elevate reservation price to cover');
  assert.ok(shortInv.recommendedBidSize > shortInv.recommendedAskSize, 'Must quote larger bid to cover short');
});

test('evaluateCustomFormula executes valid expressions and blocks code/prototype injection', () => {
  const vars = {
    midPrice: 140.05,
    bestBid: 140.00,
    bestAsk: 140.10,
    bidVol: 3000,
    askVol: 1000,
    inventory: 40,
    gamma: 0.015,
    volatility: 0.35,
    timeRemaining: 0.75,
    kappa: 1.5
  };

  // Micro-price formula evaluation
  const res = evaluateCustomFormula('(bestAsk * bidVol + bestBid * askVol) / (bidVol + askVol)', vars);
  assert.equal(res.success, true);
  assert.equal(Number(res.result.toFixed(4)), 140.0750);

  // Avellaneda-Stoikov reservation & half-spread with pow/log functions and unary minus
  const asRes = evaluateCustomFormula('midPrice - (inventory * gamma * pow(volatility, 2) * timeRemaining)', vars);
  assert.equal(asRes.success, true);
  assert.ok(asRes.result < 140.05);

  const halfSpread = evaluateCustomFormula('(gamma * pow(volatility, 2) * timeRemaining) / 2 + (1 / gamma) * log(1 + gamma / kappa)', vars);
  assert.equal(halfSpread.success, true);
  assert.ok(halfSpread.result > 0);

  // Math helper function execution (sqrt, min, max, constants)
  const mathRes = evaluateCustomFormula('sqrt(bidVol) + max(10, 5) * PI ** 0', vars);
  assert.equal(mathRes.success, true);
  assert.ok(mathRes.result > 64);

  // Unauthorized token detection
  const badRes = evaluateCustomFormula('window.location.href', vars);
  assert.equal(badRes.success, false);
  assert.ok(badRes.error?.includes('Unauthorized token'));

  // Prototype/bracket constructor injection attempts must fail safely
  const protoBypass = evaluateCustomFormula("(0)['constructor']['constructor']('return 42')()", vars);
  assert.equal(protoBypass.success, false);

  const thisBypass = evaluateCustomFormula('this.constructor', vars);
  assert.equal(thisBypass.success, false);
});

