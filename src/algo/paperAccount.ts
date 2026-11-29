/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PaperPosition {
  symbol: string;
  name: string;
  quantity: number;
  avgCostBasis: number;
  totalCost: number;
  currentPrice: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  currentNotional: number;
}

export interface ClosedTrade {
  id: string;
  symbol: string;
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  realizedPnl: number;
  realizedPnlPct: number;
  timestamp: string;
}

export interface PaperAccount {
  initialCash: number;
  cashBalance: number;
  positions: Record<string, PaperPosition>;
  realizedPnl: number;
  totalTradesExecuted: number;
  totalVolumeTraded: number;
  totalNotionalTraded: number;
  closedTrades: ClosedTrade[];
  lastUpdated: number;
}

export interface PortfolioSummary {
  initialCash: number;
  cashBalance: number;
  openPositionsCount: number;
  totalPositionValue: number;
  totalEquity: number;
  unrealizedPnl: number;
  realizedPnl: number;
  totalNetPnl: number;
  totalReturnPct: number;
  buyingPower: number;
}

const STORAGE_KEY = 'execlab_paper_account_v2';

export function createInitialAccount(initialFunding: number = 1000000): PaperAccount {
  return {
    initialCash: initialFunding,
    cashBalance: initialFunding,
    positions: {},
    realizedPnl: 0,
    totalTradesExecuted: 0,
    totalVolumeTraded: 0,
    totalNotionalTraded: 0,
    closedTrades: [],
    lastUpdated: Date.now()
  };
}

export function loadPaperAccount(): PaperAccount {
  if (typeof window === 'undefined') {
    return createInitialAccount();
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAccount();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.cashBalance !== 'number') {
      return createInitialAccount();
    }
    return parsed;
  } catch (e) {
    console.warn('Failed to parse paper account from localStorage, initializing fresh', e);
    return createInitialAccount();
  }
}

export function savePaperAccount(account: PaperAccount): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
  } catch (e) {
    console.warn('Failed to save paper account to localStorage', e);
  }
}

/**
 * Executes an algorithmic slice fill against the paper trading account.
 * Updates cash balance, cost basis, open positions, and realized P&L.
 */
export function executePaperSliceFill(
  account: PaperAccount,
  fill: {
    symbol: string;
    name: string;
    side: 'BUY' | 'SELL';
    quantity: number;
    fillPrice: number;
    timestamp?: string;
  }
): { updatedAccount: PaperAccount; realizedFromTrade: number } {
  const { symbol, name, side, quantity, fillPrice, timestamp = new Date().toLocaleTimeString() } = fill;
  const notional = quantity * fillPrice;

  const positions = { ...account.positions };
  let cashBalance = account.cashBalance;
  let realizedPnl = account.realizedPnl;
  let realizedFromTrade = 0;
  const closedTrades = [...account.closedTrades];

  if (side === 'BUY') {
    // Deduct cash for acquisition
    cashBalance -= notional;

    const existing = positions[symbol];
    if (existing) {
      const newQty = existing.quantity + quantity;
      const newTotalCost = existing.totalCost + notional;
      const newAvgCost = newTotalCost / newQty;

      positions[symbol] = {
        ...existing,
        quantity: newQty,
        avgCostBasis: Number(newAvgCost.toFixed(3)),
        totalCost: Number(newTotalCost.toFixed(2)),
        currentPrice: fillPrice,
        currentNotional: Number((newQty * fillPrice).toFixed(2)),
        unrealizedPnl: Number(((fillPrice - newAvgCost) * newQty).toFixed(2)),
        unrealizedPnlPct: Number((((fillPrice - newAvgCost) / newAvgCost) * 100).toFixed(2))
      };
    } else {
      positions[symbol] = {
        symbol,
        name,
        quantity,
        avgCostBasis: fillPrice,
        totalCost: Number(notional.toFixed(2)),
        currentPrice: fillPrice,
        currentNotional: Number(notional.toFixed(2)),
        unrealizedPnl: 0,
        unrealizedPnlPct: 0
      };
    }
  } else {
    // SELL (Liquidation / Exit)
    cashBalance += notional;

    const existing = positions[symbol];
    if (existing) {
      const qtyToClose = Math.min(existing.quantity, quantity);
      const sliceRealizedPnl = (fillPrice - existing.avgCostBasis) * qtyToClose;
      const sliceRealizedPct = ((fillPrice - existing.avgCostBasis) / existing.avgCostBasis) * 100;

      realizedPnl += sliceRealizedPnl;
      realizedFromTrade = sliceRealizedPnl;

      closedTrades.unshift({
        id: `closed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        symbol,
        quantity: qtyToClose,
        entryPrice: existing.avgCostBasis,
        exitPrice: fillPrice,
        realizedPnl: Number(sliceRealizedPnl.toFixed(2)),
        realizedPnlPct: Number(sliceRealizedPct.toFixed(2)),
        timestamp
      });

      const remainingQty = existing.quantity - qtyToClose;
      if (remainingQty <= 0) {
        delete positions[symbol];
      } else {
        const remainingCost = remainingQty * existing.avgCostBasis;
        positions[symbol] = {
          ...existing,
          quantity: remainingQty,
          totalCost: Number(remainingCost.toFixed(2)),
          currentPrice: fillPrice,
          currentNotional: Number((remainingQty * fillPrice).toFixed(2)),
          unrealizedPnl: Number(((fillPrice - existing.avgCostBasis) * remainingQty).toFixed(2)),
          unrealizedPnlPct: Number((((fillPrice - existing.avgCostBasis) / existing.avgCostBasis) * 100).toFixed(2))
        };
      }
    }
  }

  const updatedAccount: PaperAccount = {
    ...account,
    cashBalance: Number(cashBalance.toFixed(2)),
    positions,
    realizedPnl: Number(realizedPnl.toFixed(2)),
    totalTradesExecuted: account.totalTradesExecuted + 1,
    totalVolumeTraded: account.totalVolumeTraded + quantity,
    totalNotionalTraded: Number((account.totalNotionalTraded + notional).toFixed(2)),
    closedTrades: closedTrades.slice(0, 50), // keep recent 50
    lastUpdated: Date.now()
  };

  savePaperAccount(updatedAccount);
  return { updatedAccount, realizedFromTrade };
}

/**
 * Updates mark-to-market prices for all open positions in the paper account
 */
export function updatePositionsMarketPrices(
  account: PaperAccount,
  prices: Record<string, number>
): PaperAccount {
  let hasChanges = false;
  const updatedPositions: Record<string, PaperPosition> = {};

  for (const [sym, pos] of Object.entries(account.positions)) {
    const marketPrice = prices[sym];
    if (marketPrice && marketPrice !== pos.currentPrice) {
      hasChanges = true;
      const unrealizedPnl = (marketPrice - pos.avgCostBasis) * pos.quantity;
      const unrealizedPnlPct = ((marketPrice - pos.avgCostBasis) / pos.avgCostBasis) * 100;
      updatedPositions[sym] = {
        ...pos,
        currentPrice: marketPrice,
        currentNotional: Number((pos.quantity * marketPrice).toFixed(2)),
        unrealizedPnl: Number(unrealizedPnl.toFixed(2)),
        unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(2))
      };
    } else {
      updatedPositions[sym] = pos;
    }
  }

  if (!hasChanges) return account;

  const updated = {
    ...account,
    positions: updatedPositions,
    lastUpdated: Date.now()
  };
  savePaperAccount(updated);
  return updated;
}

/**
 * Computes high-level portfolio summary metrics
 */
export function calculatePortfolioSummary(account: PaperAccount): PortfolioSummary {
  const positionsList = Object.values(account.positions);
  const totalPositionValue = positionsList.reduce((sum, p) => sum + p.currentNotional, 0);
  const totalEquity = account.cashBalance + totalPositionValue;
  const unrealizedPnl = positionsList.reduce((sum, p) => sum + p.unrealizedPnl, 0);
  const totalNetPnl = totalEquity - account.initialCash;
  const totalReturnPct = account.initialCash > 0 ? (totalNetPnl / account.initialCash) * 100 : 0;

  return {
    initialCash: account.initialCash,
    cashBalance: Number(account.cashBalance.toFixed(2)),
    openPositionsCount: positionsList.length,
    totalPositionValue: Number(totalPositionValue.toFixed(2)),
    totalEquity: Number(totalEquity.toFixed(2)),
    unrealizedPnl: Number(unrealizedPnl.toFixed(2)),
    realizedPnl: Number(account.realizedPnl.toFixed(2)),
    totalNetPnl: Number(totalNetPnl.toFixed(2)),
    totalReturnPct: Number(totalReturnPct.toFixed(2)),
    buyingPower: Number(account.cashBalance.toFixed(2))
  };
}
