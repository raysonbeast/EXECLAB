/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { 
  createInitialAccount, 
  executePaperSliceFill, 
  updatePositionsMarketPrices, 
  calculatePortfolioSummary 
} from './paperAccount';

test('createInitialAccount initializes with specified funding and clean slate', () => {
  const account = createInitialAccount(500000);
  assert.equal(account.initialCash, 500000);
  assert.equal(account.cashBalance, 500000);
  assert.equal(account.realizedPnl, 0);
  assert.equal(Object.keys(account.positions).length, 0);
});

test('executePaperSliceFill deducts cash and builds position with blended cost basis on BUY', () => {
  let account = createInitialAccount(1000000);

  // Buy 1: 1,000 shares @ $100 = $100,000
  const fill1 = executePaperSliceFill(account, {
    symbol: 'NVDA',
    name: 'NVIDIA Corp',
    side: 'BUY',
    quantity: 1000,
    fillPrice: 100
  });
  account = fill1.updatedAccount;

  assert.equal(account.cashBalance, 900000);
  assert.equal(account.positions['NVDA'].quantity, 1000);
  assert.equal(account.positions['NVDA'].avgCostBasis, 100);

  // Buy 2: 1,000 shares @ $120 = $120,000
  // Blended cost: (1000*100 + 1000*120) / 2000 = $110
  const fill2 = executePaperSliceFill(account, {
    symbol: 'NVDA',
    name: 'NVIDIA Corp',
    side: 'BUY',
    quantity: 1000,
    fillPrice: 120
  });
  account = fill2.updatedAccount;

  assert.equal(account.cashBalance, 780000);
  assert.equal(account.positions['NVDA'].quantity, 2000);
  assert.equal(account.positions['NVDA'].avgCostBasis, 110);
});

test('executePaperSliceFill adds cash and realizes P&L on SELL', () => {
  let account = createInitialAccount(1000000);

  // Acquire 1,000 NVDA @ $100 (Cash: 900,000)
  account = executePaperSliceFill(account, {
    symbol: 'NVDA',
    name: 'NVIDIA Corp',
    side: 'BUY',
    quantity: 1000,
    fillPrice: 100
  }).updatedAccount;

  // Sell 500 NVDA @ $150 (Proceeds: $75,000, Realized PnL: (150 - 100) * 500 = $25,000)
  const sellResult = executePaperSliceFill(account, {
    symbol: 'NVDA',
    name: 'NVIDIA Corp',
    side: 'SELL',
    quantity: 500,
    fillPrice: 150
  });
  account = sellResult.updatedAccount;

  assert.equal(account.cashBalance, 975000); // 900,000 + 75,000
  assert.equal(account.realizedPnl, 25000);
  assert.equal(account.positions['NVDA'].quantity, 500);
  assert.equal(account.closedTrades.length, 1);
  assert.equal(account.closedTrades[0].realizedPnl, 25000);

  // Close remaining 500 NVDA @ $130 (Proceeds: $65,000, Realized PnL: (130 - 100) * 500 = $15,000)
  account = executePaperSliceFill(account, {
    symbol: 'NVDA',
    name: 'NVIDIA Corp',
    side: 'SELL',
    quantity: 500,
    fillPrice: 130
  }).updatedAccount;

  assert.equal(account.cashBalance, 1040000); // 975,000 + 65,000
  assert.equal(account.realizedPnl, 40000); // 25,000 + 15,000
  assert.equal(account.positions['NVDA'], undefined, 'Position should be deleted when completely closed');
});

test('calculatePortfolioSummary accurately calculates equity, total P&L, and returns', () => {
  let account = createInitialAccount(100000);

  // Buy 500 shares @ $100 = $50,000 (Cash remaining: $50,000)
  account = executePaperSliceFill(account, {
    symbol: 'AAPL',
    name: 'Apple Inc',
    side: 'BUY',
    quantity: 500,
    fillPrice: 100
  }).updatedAccount;

  // Market price rises to $120 (Position notional: 500 * 120 = $60,000)
  account = updatePositionsMarketPrices(account, { 'AAPL': 120 });

  const summary = calculatePortfolioSummary(account);
  assert.equal(summary.cashBalance, 50000);
  assert.equal(summary.totalPositionValue, 60000);
  assert.equal(summary.totalEquity, 110000);
  assert.equal(summary.unrealizedPnl, 10000);
  assert.equal(summary.totalNetPnl, 10000);
  assert.equal(summary.totalReturnPct, 10);
});
