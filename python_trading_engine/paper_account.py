"""
Persistent Paper Trading Account Engine - Python Implementation
Tracks real cash balance, open inventory, blended cost basis, and realized P&L across trades.
Saves and loads state from paper_account.json.
"""

import json
import os
import time
from dataclasses import dataclass, field, asdict
from typing import Dict, List, Optional, Tuple, Any

ACCOUNT_FILE = os.environ.get('EXECLAB_PAPER_ACCOUNT_FILE') or os.path.join(
    os.path.dirname(__file__), 'paper_account.json'
)

@dataclass
class PaperPosition:
    symbol: str
    name: str
    quantity: int
    avg_cost_basis: float
    total_cost: float
    current_price: float
    unrealized_pnl: float
    unrealized_pnl_pct: float
    current_notional: float

@dataclass
class ClosedTrade:
    id: str
    symbol: str
    quantity: int
    entry_price: float
    exit_price: float
    realized_pnl: float
    realized_pnl_pct: float
    timestamp: str

@dataclass
class PaperAccount:
    initial_cash: float = 1_000_000.0
    cash_balance: float = 1_000_000.0
    positions: Dict[str, PaperPosition] = field(default_factory=dict)
    realized_pnl: float = 0.0
    total_trades_executed: int = 0
    total_volume_traded: int = 0
    total_notional_traded: float = 0.0
    closed_trades: List[ClosedTrade] = field(default_factory=list)
    last_updated: float = field(default_factory=time.time)

@dataclass
class PortfolioSummary:
    initial_cash: float
    cash_balance: float
    open_positions_count: int
    total_position_value: float
    total_equity: float
    unrealized_pnl: float
    realized_pnl: float
    total_net_pnl: float
    total_return_pct: float
    buying_power: float


def create_initial_account(initial_funding: float = 1_000_000.0) -> PaperAccount:
    return PaperAccount(
        initial_cash=initial_funding,
        cash_balance=initial_funding,
        positions={},
        realized_pnl=0.0,
        total_trades_executed=0,
        total_volume_traded=0,
        total_notional_traded=0.0,
        closed_trades=[],
        last_updated=time.time()
    )


def load_paper_account(file_path: str = ACCOUNT_FILE) -> PaperAccount:
    """Loads account from JSON disk storage, initializing default account if not present."""
    if not os.path.exists(file_path):
        acct = create_initial_account()
        save_paper_account(acct, file_path)
        return acct

    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            data = json.load(f)

        positions: Dict[str, PaperPosition] = {}
        for sym, p in data.get('positions', {}).items():
            positions[sym] = PaperPosition(
                symbol=p['symbol'],
                name=p['name'],
                quantity=int(p['quantity']),
                avg_cost_basis=float(p['avg_cost_basis']),
                total_cost=float(p['total_cost']),
                current_price=float(p['current_price']),
                unrealized_pnl=float(p['unrealized_pnl']),
                unrealized_pnl_pct=float(p['unrealized_pnl_pct']),
                current_notional=float(p['current_notional'])
            )

        closed_trades: List[ClosedTrade] = []
        for t in data.get('closed_trades', []):
            closed_trades.append(ClosedTrade(
                id=t['id'],
                symbol=t['symbol'],
                quantity=int(t['quantity']),
                entry_price=float(t['entry_price']),
                exit_price=float(t['exit_price']),
                realized_pnl=float(t['realized_pnl']),
                realized_pnl_pct=float(t['realized_pnl_pct']),
                timestamp=t['timestamp']
            ))

        return PaperAccount(
            initial_cash=float(data.get('initial_cash', 1000000.0)),
            cash_balance=float(data.get('cash_balance', 1000000.0)),
            positions=positions,
            realized_pnl=float(data.get('realized_pnl', 0.0)),
            total_trades_executed=int(data.get('total_trades_executed', 0)),
            total_volume_traded=int(data.get('total_volume_traded', 0)),
            total_notional_traded=float(data.get('total_notional_traded', 0.0)),
            closed_trades=closed_trades,
            last_updated=float(data.get('last_updated', time.time()))
        )
    except Exception as e:
        print(f"[PaperAccount] Error loading {file_path}: {e}. Creating fresh account.")
        return create_initial_account()


def save_paper_account(account: PaperAccount, file_path: str = ACCOUNT_FILE) -> None:
    """Saves paper account state to JSON file."""
    try:
        data = {
            'initial_cash': account.initial_cash,
            'cash_balance': round(account.cash_balance, 2),
            'positions': {
                sym: asdict(pos) for sym, pos in account.positions.items()
            },
            'realized_pnl': round(account.realized_pnl, 2),
            'total_trades_executed': account.total_trades_executed,
            'total_volume_traded': account.total_volume_traded,
            'total_notional_traded': round(account.total_notional_traded, 2),
            'closed_trades': [asdict(t) for t in account.closed_trades[:50]],
            'last_updated': time.time()
        }
        with open(file_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2)
    except Exception as e:
        print(f"[PaperAccount] Error saving account to {file_path}: {e}")


def execute_paper_slice_fill(
    account: PaperAccount,
    symbol: str,
    name: str,
    side: str,  # 'BUY' | 'SELL'
    quantity: int,
    fill_price: float,
    timestamp: Optional[str] = None,
    save: bool = True
) -> Tuple[PaperAccount, float]:
    """
    Executes a slice fill against the persistent paper trading portfolio.
    - BUY: Debits cash, blends weighted average cost basis (WACB)
    - SELL: Credits cash, decrements position, realizes locked-in P&L
    """
    if timestamp is None:
        timestamp = time.strftime('%H:%M:%S')

    notional = quantity * fill_price
    cash_balance = account.cash_balance
    realized_pnl = account.realized_pnl
    realized_from_trade = 0.0
    positions = dict(account.positions)
    closed_trades = list(account.closed_trades)

    if side == 'BUY':
        cash_balance -= notional
        existing = positions.get(symbol)
        if existing:
            new_qty = existing.quantity + quantity
            new_total_cost = existing.total_cost + notional
            new_avg_cost = new_total_cost / new_qty

            positions[symbol] = PaperPosition(
                symbol=symbol,
                name=name,
                quantity=new_qty,
                avg_cost_basis=round(new_avg_cost, 3),
                total_cost=round(new_total_cost, 2),
                current_price=fill_price,
                current_notional=round(new_qty * fill_price, 2),
                unrealized_pnl=round((fill_price - new_avg_cost) * new_qty, 2),
                unrealized_pnl_pct=round(((fill_price - new_avg_cost) / new_avg_cost) * 100.0, 2)
            )
        else:
            positions[symbol] = PaperPosition(
                symbol=symbol,
                name=name,
                quantity=quantity,
                avg_cost_basis=round(fill_price, 3),
                total_cost=round(notional, 2),
                current_price=fill_price,
                current_notional=round(notional, 2),
                unrealized_pnl=0.0,
                unrealized_pnl_pct=0.0
            )
    else:  # SELL
        cash_balance += notional
        existing = positions.get(symbol)
        if existing:
            qty_to_close = min(existing.quantity, quantity)
            slice_realized = (fill_price - existing.avg_cost_basis) * qty_to_close
            slice_realized_pct = ((fill_price - existing.avg_cost_basis) / existing.avg_cost_basis) * 100.0

            realized_pnl += slice_realized
            realized_from_trade = slice_realized

            trade_record = ClosedTrade(
                id=f"closed-{int(time.time() * 1000)}-{os.urandom(2).hex()}",
                symbol=symbol,
                quantity=qty_to_close,
                entry_price=existing.avg_cost_basis,
                exit_price=fill_price,
                realized_pnl=round(slice_realized, 2),
                realized_pnl_pct=round(slice_realized_pct, 2),
                timestamp=timestamp
            )
            closed_trades.insert(0, trade_record)

            remaining_qty = existing.quantity - qty_to_close
            if remaining_qty <= 0:
                del positions[symbol]
            else:
                remaining_cost = remaining_qty * existing.avg_cost_basis
                positions[symbol] = PaperPosition(
                    symbol=symbol,
                    name=name,
                    quantity=remaining_qty,
                    avg_cost_basis=existing.avg_cost_basis,
                    total_cost=round(remaining_cost, 2),
                    current_price=fill_price,
                    current_notional=round(remaining_qty * fill_price, 2),
                    unrealized_pnl=round((fill_price - existing.avg_cost_basis) * remaining_qty, 2),
                    unrealized_pnl_pct=round(((fill_price - existing.avg_cost_basis) / existing.avg_cost_basis) * 100.0, 2)
                )

    updated_account = PaperAccount(
        initial_cash=account.initial_cash,
        cash_balance=round(cash_balance, 2),
        positions=positions,
        realized_pnl=round(realized_pnl, 2),
        total_trades_executed=account.total_trades_executed + 1,
        total_volume_traded=account.total_volume_traded + quantity,
        total_notional_traded=round(account.total_notional_traded + notional, 2),
        closed_trades=closed_trades[:50],
        last_updated=time.time()
    )

    if save:
        save_paper_account(updated_account)

    return updated_account, realized_from_trade


def calculate_portfolio_summary(account: PaperAccount) -> PortfolioSummary:
    """Computes total equity, unrealized P&L, realized P&L, return %, and buying power."""
    pos_list = list(account.positions.values())
    total_pos_val = sum(p.current_notional for p in pos_list)
    total_equity = account.cash_balance + total_pos_val
    unrealized_pnl = sum(p.unrealized_pnl for p in pos_list)
    total_net_pnl = total_equity - account.initial_cash
    total_return_pct = (total_net_pnl / account.initial_cash * 100.0) if account.initial_cash > 0 else 0.0

    return PortfolioSummary(
        initial_cash=account.initial_cash,
        cash_balance=round(account.cash_balance, 2),
        open_positions_count=len(pos_list),
        total_position_value=round(total_pos_val, 2),
        total_equity=round(total_equity, 2),
        unrealized_pnl=round(unrealized_pnl, 2),
        realized_pnl=round(account.realized_pnl, 2),
        total_net_pnl=round(total_net_pnl, 2),
        total_return_pct=round(total_return_pct, 2),
        buying_power=round(account.cash_balance, 2)
    )
