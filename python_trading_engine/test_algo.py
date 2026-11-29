"""
Unit Test Suite for Python Trading Engine
Tests parity with algorithmic formulas:
- Intraday volume smile normalization
- TWAP and VWAP exact quantity conservation
- Almgren-Chriss monotonic liquidation
- POV participation sizing
- Circuit Breaker evaluations (including Master Bypass Toggle)
- Paper Trading Cash & Position accounting
"""

import unittest
import math
from algo_engine import (
    generate_intraday_volume_profile,
    calculate_twap_schedule,
    calculate_vwap_schedule,
    calculate_almgren_chriss_trajectory,
    calculate_pov_slice,
    calculate_micro_price,
    calculate_weighted_mid_price,
    calculate_avellaneda_stoikov,
    calculate_market_impact,
    evaluate_circuit_breakers,
    check_auto_exit_triggers
)
from types_def import AlgoConfig
from paper_account import (
    create_initial_account,
    execute_paper_slice_fill,
    calculate_portfolio_summary
)

class TestAlgoEnginePython(unittest.TestCase):

    def test_volume_smile_weights(self):
        weights = generate_intraday_volume_profile(10)
        self.assertEqual(len(weights), 10)
        self.assertAlmostEqual(sum(weights), 1.0, places=5)
        # First and last buckets should have elevated weight vs mid-day
        self.assertGreater(weights[0], weights[5])
        self.assertGreater(weights[9], weights[5])

    def test_twap_schedule_conservation(self):
        total_qty = 25000
        slices = calculate_twap_schedule(total_qty, 12, jitter_pct=0.15)
        self.assertEqual(len(slices), 12)
        self.assertEqual(sum(slices), total_qty)
        for s in slices:
            self.assertGreater(s, 0)

    def test_vwap_schedule_conservation(self):
        total_qty = 100000
        slices = calculate_vwap_schedule(total_qty, 15, jitter_pct=0.05)
        self.assertEqual(len(slices), 15)
        self.assertEqual(sum(slices), total_qty)

    def test_almgren_chriss_trajectory(self):
        total_qty = 50000
        slices = calculate_almgren_chriss_trajectory(total_qty, 10, risk_lambda=1e-4)
        self.assertEqual(len(slices), 10)
        self.assertEqual(sum(slices), total_qty)
        for s in slices:
            self.assertGreater(s, 0)

    def test_pov_slice_calculation(self):
        slice_qty = calculate_pov_slice(10000, 0.20, 50000)
        # 10000 * (0.20 / 0.80) = 2500
        self.assertEqual(slice_qty, 2500)

    def test_micro_price(self):
        # Bid 100 with size 300, Ask 101 with size 100
        # P_micro = (100*100 + 101*300) / 400 = (10000 + 30300) / 400 = 40300 / 400 = 100.75
        mp = calculate_micro_price(100.0, 101.0, 300, 100)
        self.assertEqual(mp, 100.75)

    def test_weighted_mid_price(self):
        # Bid 100 with size 300, Ask 101 with size 100
        # P_wmid = (100*300 + 101*100) / 400 = (30000 + 10100) / 400 = 40100 / 400 = 100.25
        wmid = calculate_weighted_mid_price(100.0, 101.0, 300, 100)
        self.assertEqual(wmid, 100.25)

    def test_avellaneda_stoikov_inventory_control(self):
        mid = 140.0
        # Zero inventory: reservation == mid
        res_zero = calculate_avellaneda_stoikov(mid, 0, sigma=0.30, gamma=0.01, kappa=1.5)
        self.assertAlmostEqual(res_zero.reservation_price, 140.0, places=3)
        self.assertEqual(res_zero.recommended_bid_size, res_zero.recommended_ask_size)

        # Long inventory: reservation price discounts below mid
        res_long = calculate_avellaneda_stoikov(mid, 50, sigma=0.30, gamma=0.01, kappa=1.5)
        self.assertLess(res_long.reservation_price, mid)
        self.assertGreater(res_long.recommended_ask_size, res_long.recommended_bid_size)

        # Short inventory: reservation price elevates above mid
        res_short = calculate_avellaneda_stoikov(mid, -50, sigma=0.30, gamma=0.01, kappa=1.5)
        self.assertGreater(res_short.reservation_price, mid)
        self.assertGreater(res_short.recommended_bid_size, res_short.recommended_ask_size)

    def test_circuit_breakers_master_bypass(self):
        config = AlgoConfig(
            symbol='AAPL',
            side='BUY',
            strategy='vwap',
            total_quantity=10000,
            max_spread_bps_halt=20.0,
            circuit_breakers_enabled=False  # Master switch TURNED OFF
        )
        # Even with an extreme 150 bps spread blowout, should return NOT triggered
        cb = evaluate_circuit_breakers(config, current_spread_bps=150.0, current_price=230.0, arrival_price=220.0, last_slippage_bps=50.0)
        self.assertFalse(cb['triggered'])

    def test_circuit_breakers_active(self):
        config = AlgoConfig(
            symbol='AAPL',
            side='BUY',
            strategy='vwap',
            total_quantity=10000,
            max_spread_bps_halt=20.0,
            circuit_breakers_enabled=True  # Active
        )
        cb = evaluate_circuit_breakers(config, current_spread_bps=25.0, current_price=230.0, arrival_price=220.0, last_slippage_bps=5.0)
        self.assertTrue(cb['triggered'])
        self.assertIn("Spread blown out", cb['reason'])

    def test_paper_trading_execution(self):
        acct = create_initial_account(1_000_000.0)
        # BUY 1,000 NVDA at $140
        acct, _ = execute_paper_slice_fill(acct, 'NVDA', 'Nvidia', 'BUY', 1000, 140.0, save=False)
        self.assertEqual(acct.cash_balance, 860_000.0)
        self.assertIn('NVDA', acct.positions)
        self.assertEqual(acct.positions['NVDA'].quantity, 1000)
        self.assertEqual(acct.positions['NVDA'].avg_cost_basis, 140.0)

        # SELL 500 NVDA at $150 -> $5,000 realized profit
        acct, realized = execute_paper_slice_fill(acct, 'NVDA', 'Nvidia', 'SELL', 500, 150.0, save=False)
        self.assertEqual(acct.cash_balance, 935_000.0)
        self.assertEqual(acct.positions['NVDA'].quantity, 500)
        self.assertEqual(realized, 5000.0)
        self.assertEqual(acct.realized_pnl, 5000.0)

        summary = calculate_portfolio_summary(acct)
        self.assertEqual(summary.realized_pnl, 5000.0)
        self.assertEqual(summary.open_positions_count, 1)

if __name__ == '__main__':
    unittest.main()
