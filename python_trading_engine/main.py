#!/usr/bin/env python3
"""
Institutional Algorithmic Trading Execution Runner (Python)
Usage:
  python3 main.py --symbol AAPL --side BUY --strategy vwap --qty 10000 --turn-off-breakers
  python3 main.py --symbol NVDA --side BUY --strategy almgren-chriss --qty 50000
  python3 main.py --json '{"symbol":"SPY","side":"BUY","strategy":"twap","totalQuantity":5000,"circuitBreakersEnabled":false}'
"""

import sys
import os
import json
import argparse
import time
from typing import List

# Ensure python_trading_engine directory is on sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from types_def import AlgoConfig, OrderSlice, Level2Quote, OrderBook, TCAMetrics
from algo_engine import (
    calculate_twap_schedule,
    calculate_vwap_schedule,
    calculate_almgren_chriss_trajectory,
    calculate_pov_slice,
    calculate_market_impact,
    evaluate_circuit_breakers,
    calculate_tca_metrics,
    generate_level2_book
)
from paper_account import (
    load_paper_account,
    execute_paper_slice_fill,
    calculate_portfolio_summary
)
from market_data import fetch_live_quote


def run_execution(config: AlgoConfig, execute_slices: bool = True, output_json: bool = False) -> dict:
    """
    Executes algorithmic order, updates paper account, and computes TCA benchmarks.
    """
    # 1. Fetch real-time market price
    quote = fetch_live_quote(config.symbol)
    if quote and quote['price'] > 0:
        arrival_price = quote['price']
        symbol_name = quote.get('name', config.symbol)
    else:
        # Fallback benchmark prices if upstream is slow
        fallback_prices = {
            'NVDA': 141.50, 'AAPL': 232.80, 'MSFT': 428.15,
            'SPY': 585.30, 'BTC-USD': 67500.0, 'ETH-USD': 2550.0
        }
        arrival_price = fallback_prices.get(config.symbol, 150.0)
        symbol_name = config.symbol

    # 2. Determine slice schedule based on strategy
    num_slices = max(3, min(60, config.duration_seconds // max(1, config.slice_interval_seconds)))

    if config.strategy == 'twap':
        quantities = calculate_twap_schedule(config.total_quantity, num_slices, config.jitter_pct)
    elif config.strategy == 'vwap':
        quantities = calculate_vwap_schedule(config.total_quantity, num_slices, config.jitter_pct)
    elif config.strategy == 'almgren-chriss':
        quantities = calculate_almgren_chriss_trajectory(config.total_quantity, num_slices, config.risk_aversion_lambda)
    elif config.strategy == 'iceberg':
        # Split into randomized hidden clips
        base_clip = min(config.iceberg_display_qty, config.total_quantity // num_slices)
        quantities = calculate_twap_schedule(config.total_quantity, num_slices, jitter_pct=0.25)
    elif config.strategy == 'sniper':
        # Fast front-loaded execution
        quantities = calculate_twap_schedule(config.total_quantity, max(3, num_slices // 2), jitter_pct=0.05)
    else:  # pov
        quantities = calculate_vwap_schedule(config.total_quantity, num_slices, 0.05)

    # 3. Simulate execution slice by slice
    account = load_paper_account()
    slices: List[OrderSlice] = []
    current_price = arrival_price
    cum_market_vol = 50000.0
    cum_market_notional = 50000.0 * arrival_price
    last_slippage_bps = 2.5
    circuit_breaker_halted = False
    halt_reason = None

    for i, qty in enumerate(quantities):
        # Generate simulated order book
        book = generate_level2_book(current_price, 4.0)
        available_depth = sum(q.size for q in (book.asks if config.side == 'BUY' else book.bids)[:3])

        # Check circuit breakers
        cb_check = evaluate_circuit_breakers(
            config=config,
            current_spread_bps=book.spread_bps,
            current_price=current_price,
            arrival_price=arrival_price,
            last_slippage_bps=last_slippage_bps
        )

        if cb_check['triggered']:
            circuit_breaker_halted = True
            halt_reason = cb_check.get('reason')
            # Record halted slice
            slices.append(OrderSlice(
                id=f"slice-py-{i+1}",
                slice_index=i + 1,
                total_slices=len(quantities),
                scheduled_time=i * config.slice_interval_seconds,
                quantity=qty,
                filled_quantity=0,
                target_price=current_price,
                executed_price=current_price,
                slippage_bps=0.0,
                market_impact_bps=0.0,
                venue=config.venue,
                status='SKIPPED',
                timestamp=time.strftime('%H:%M:%S'),
                notes=f"Circuit Breaker Halt: {halt_reason}"
            ))
            break

        # Calculate market impact & slippage
        temp_impact, perm_impact, slippage = calculate_market_impact(
            qty, available_depth, book.spread_bps, config.urgency
        )
        last_slippage_bps = slippage

        # Determine executed price
        price_drift = (slippage / 10000.0) * current_price
        executed_price = round(current_price + (price_drift if config.side == 'BUY' else -price_drift), 3)

        # Execute against paper trading account
        account, realized_pnl = execute_paper_slice_fill(
            account=account,
            symbol=config.symbol,
            name=symbol_name,
            side=config.side,
            quantity=qty,
            fill_price=executed_price,
            timestamp=time.strftime('%H:%M:%S'),
            save=execute_slices
        )

        slices.append(OrderSlice(
            id=f"slice-py-{i+1}",
            slice_index=i + 1,
            total_slices=len(quantities),
            scheduled_time=i * config.slice_interval_seconds,
            quantity=qty,
            filled_quantity=qty,
            target_price=round(current_price, 2),
            executed_price=executed_price,
            slippage_bps=slippage,
            market_impact_bps=temp_impact,
            venue=config.venue,
            status='FILLED',
            timestamp=time.strftime('%H:%M:%S'),
            notes="Executed via Python Algorithmic Engine"
        ))

        # Shift market price slightly due to permanent impact
        perm_drift = (perm_impact / 10000.0) * current_price
        current_price = round(current_price + (perm_drift if config.side == 'BUY' else -perm_drift), 2)
        cum_market_vol += qty * 2.5
        cum_market_notional += qty * 2.5 * current_price

    # 4. Calculate TCA & Portfolio summary
    market_vwap = cum_market_notional / max(1.0, cum_market_vol)
    tca = calculate_tca_metrics(
        arrival_price=arrival_price,
        current_price=current_price,
        side=config.side,
        slices=slices,
        market_vwap=market_vwap,
        total_qty=config.total_quantity
    )
    portfolio = calculate_portfolio_summary(account)

    result = {
        'status': 'HALTED_CIRCUIT_BREAKER' if circuit_breaker_halted else 'COMPLETED',
        'halt_reason': halt_reason,
        'config': {
            'symbol': config.symbol,
            'side': config.side,
            'strategy': config.strategy,
            'total_quantity': config.total_quantity,
            'circuit_breakers_enabled': config.circuit_breakers_enabled
        },
        'tca': {
            'arrival_price': tca.arrival_price,
            'current_price': tca.current_price,
            'executed_quantity': tca.executed_quantity,
            'total_quantity': tca.total_quantity,
            'progress_pct': tca.progress_pct,
            'executed_avg_price': tca.executed_avg_price,
            'market_vwap': tca.market_vwap,
            'executed_vwap': tca.executed_vwap,
            'vwap_alpha_bps': tca.vwap_alpha_bps,
            'implementation_shortfall_dollars': tca.implementation_shortfall_dollars,
            'total_slippage_dollars': tca.total_slippage_dollars,
            'total_slippage_bps': tca.total_slippage_bps,
            'algo_savings_dollars': tca.algo_savings_dollars,
            'unrealized_pnl_dollars': tca.unrealized_pnl_dollars,
            'unrealized_pnl_pct': tca.unrealized_pnl_pct
        },
        'portfolio': {
            'cash_balance': portfolio.cash_balance,
            'total_equity': portfolio.total_equity,
            'open_positions_count': portfolio.open_positions_count,
            'realized_pnl': portfolio.realized_pnl,
            'unrealized_pnl': portfolio.unrealized_pnl,
            'total_net_pnl': portfolio.total_net_pnl,
            'total_return_pct': portfolio.total_return_pct
        },
        'slices': [
            {
                'id': s.id,
                'slice_index': s.slice_index,
                'total_slices': s.total_slices,
                'quantity': s.quantity,
                'filled_quantity': s.filled_quantity,
                'executed_price': s.executed_price,
                'slippage_bps': s.slippage_bps,
                'market_impact_bps': s.market_impact_bps,
                'status': s.status,
                'timestamp': s.timestamp,
                'notes': s.notes
            }
            for s in slices
        ]
    }

    if output_json:
        print(json.dumps(result))
    else:
        print("=================================================================")
        print(f"  EXECLAB PYTHON TRADING ENGINE - EXECUTION REPORT")
        print("=================================================================")
        print(f"  Symbol:            {config.symbol} ({symbol_name})")
        print(f"  Side:              {config.side}")
        print(f"  Strategy:          {config.strategy.upper()}")
        print(f"  Total Order Qty:   {config.total_quantity:,} shares")
        print(f"  Circuit Breakers:  {'TURNED OFF (BYPASSED)' if not config.circuit_breakers_enabled else 'ACTIVE (ON)'}")
        print(f"  Execution Status:  {result['status']}")
        if halt_reason:
            print(f"  Halt Reason:       {halt_reason}")
        print("-----------------------------------------------------------------")
        print(f"  Arrival Price:     ${tca.arrival_price:.2f}")
        print(f"  Avg Executed Px:   ${tca.executed_avg_price:.3f}")
        print(f"  Market VWAP:       ${tca.market_vwap:.3f}")
        print(f"  VWAP Alpha:        {'+' if tca.vwap_alpha_bps >= 0 else ''}{tca.vwap_alpha_bps:.2f} bps ({'OUTPERFORMANCE' if tca.vwap_alpha_bps >= 0 else 'UNDERPERFORMANCE'})")
        print(f"  Total Slippage:    {tca.total_slippage_bps:.2f} bps (${tca.total_slippage_dollars:,.2f})")
        print(f"  Algo Cost Savings: ${tca.algo_savings_dollars:,.2f} vs naive block dumping")
        print("-----------------------------------------------------------------")
        print(f"  Paper Account Cash:    ${portfolio.cash_balance:,.2f}")
        print(f"  Total Portfolio Equity: ${portfolio.total_equity:,.2f}")
        print(f"  Realized P&L:          ${portfolio.realized_pnl:,.2f}")
        print(f"  Unrealized P&L:        ${portfolio.unrealized_pnl:,.2f}")
        print(f"  Total Net Return:      {'+' if portfolio.total_return_pct >= 0 else ''}{portfolio.total_return_pct:.2f}%")
        print(f"  Executed Slices:       {len(slices)} slices dispatched")
        print("=================================================================\n")

    return result


def main():
    parser = argparse.ArgumentParser(description="ExecLab Institutional Trading Engine (Python)")
    parser.add_argument('--symbol', type=str, default='NVDA', help="Asset ticker symbol")
    parser.add_argument('--side', type=str, choices=['BUY', 'SELL'], default='BUY', help="Order side")
    parser.add_argument('--strategy', type=str, choices=['twap', 'vwap', 'pov', 'almgren-chriss', 'iceberg', 'sniper'], default='vwap')
    parser.add_argument('--qty', type=int, default=10000, help="Total order quantity")
    parser.add_argument('--duration', type=int, default=60, help="Total execution duration in seconds")
    parser.add_argument('--interval', type=int, default=5, help="Slice interval in seconds")
    parser.add_argument('--limit-price', type=float, default=None, help="Collar limit price")
    parser.add_argument('--turn-off-breakers', action='store_true', help="Turn off circuit breakers completely")
    parser.add_argument('--json-input', type=str, default=None, help="JSON configuration payload")
    parser.add_argument('--json', action='store_true', help="Output results in JSON format")

    args = parser.parse_args()

    if args.json_input:
        payload = json.loads(args.json_input)
        config = AlgoConfig(
            symbol=payload.get('symbol', 'NVDA'),
            side=payload.get('side', 'BUY'),
            strategy=payload.get('strategy', 'vwap'),
            total_quantity=int(payload.get('totalQuantity', 10000)),
            duration_seconds=int(payload.get('durationSeconds', 60)),
            slice_interval_seconds=int(payload.get('sliceIntervalSeconds', 5)),
            limit_price=payload.get('limitPrice'),
            circuit_breakers_enabled=bool(payload.get('circuitBreakersEnabled', True))
        )
    else:
        config = AlgoConfig(
            symbol=args.symbol.upper(),
            side=args.side,
            strategy=args.strategy,
            total_quantity=args.qty,
            duration_seconds=args.duration,
            slice_interval_seconds=args.interval,
            limit_price=args.limit_price,
            circuit_breakers_enabled=not args.turn_off_breakers
        )

    run_execution(config, execute_slices=True, output_json=args.json)


if __name__ == '__main__':
    main()
