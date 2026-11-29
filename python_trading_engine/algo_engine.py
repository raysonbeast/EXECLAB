"""
Institutional Algorithmic Execution Engine - Python Implementation
100% identical mathematical formulas and logic to original TypeScript codebase:
- TWAP with randomized anti-gaming jitter
- Intraday Volume Smile U-curve
- VWAP profile schedule
- Almgren-Chriss optimal liquidation calculus (sinh / cosh trajectory)
- Dynamic POV (Percentage of Volume) sizing
- Micro-price order book weighting
- Square-root market impact modeling
- Circuit Breaker evaluation with full master bypass toggle support
- Automated Take-Profit & Stop-Loss bracket triggers
- Real-time Transaction Cost Analysis (TCA)
"""

import math
import random
from typing import List, Dict, Tuple, Optional, Any
from types_def import (
    AlgoConfig,
    OrderSlice,
    OrderBook,
    Level2Quote,
    TCAMetrics,
    OrderSide,
    UrgencyType,
    AvellanedaStoikovQuotes
)

def generate_intraday_volume_profile(num_buckets: int) -> List[float]:
    """
    Standard institutional intraday volume U-curve ("Volume Smile").
    Trading volume is traditionally highest at market open (first 30-60 mins),
    drops during mid-day lunch hours, and surges into the closing bell (last 30-45 mins).
    """
    if num_buckets <= 1:
        return [1.0]

    weights: List[float] = []
    for i in range(num_buckets):
        x = i / (num_buckets - 1)  # 0.0 to 1.0
        # Quadratic U-curve with open spike and close surge: 4*(x-0.5)^2 + 0.35
        u_curve = 4.0 * math.pow(x - 0.5, 2) + 0.35
        # Morning open boost
        open_boost = math.exp(-x * 8.0) * 0.45
        # Closing cross boost
        close_boost = math.exp(-(1.0 - x) * 8.0) * 0.55
        weights.append(u_curve + open_boost + close_boost)

    total = sum(weights)
    return [w / total for w in weights]


def calculate_twap_schedule(
    total_qty: int,
    num_slices: int,
    jitter_pct: float = 0.10,
    random_fn = random.random
) -> List[int]:
    """
    Calculates TWAP (Time-Weighted Average Price) scheduled slice sizes.
    Slices total order volume evenly across time intervals with optional anti-detection jitter.
    """
    if num_slices <= 0:
        return []
    if num_slices == 1:
        return [total_qty]

    base_slice = total_qty / num_slices
    raw_slices: List[int] = []

    for _ in range(num_slices):
        # Apply controlled random jitter around the base: [-jitter_pct, +jitter_pct]
        jitter = (random_fn() * 2.0 - 1.0) * jitter_pct
        raw_slices.append(max(1, round(base_slice * (1.0 + jitter))))

    # Normalize so the sum strictly matches total_qty exactly
    total_raw = sum(raw_slices)
    remaining = total_qty
    normalized: List[int] = []

    for idx, s in enumerate(raw_slices):
        if idx == num_slices - 1:
            normalized.append(max(1, remaining))
            break
        val = max(1, round((s / total_raw) * total_qty))
        val = min(val, remaining - (num_slices - 1 - idx))
        remaining -= val
        normalized.append(val)

    return normalized


def calculate_vwap_schedule(
    total_qty: int,
    num_slices: int,
    jitter_pct: float = 0.05,
    random_fn = random.random
) -> List[int]:
    """
    Calculates VWAP (Volume-Weighted Average Price) scheduled slice sizes.
    Allocates quantities proportional to historical intraday volume profile buckets.
    """
    if num_slices <= 0:
        return []
    if num_slices == 1:
        return [total_qty]

    volume_weights = generate_intraday_volume_profile(num_slices)
    remaining = total_qty
    slices: List[int] = []

    for i in range(num_slices):
        if i == num_slices - 1:
            slices.append(max(1, remaining))
            break
        weight = volume_weights[i]
        jitter = (random_fn() * 2.0 - 1.0) * jitter_pct
        qty = max(1, round(total_qty * weight * (1.0 + jitter)))
        actual_qty = min(qty, remaining - (num_slices - 1 - i))
        slices.append(actual_qty)
        remaining -= actual_qty

    return slices


def calculate_almgren_chriss_trajectory(
    total_qty: int,
    num_steps: int,
    risk_lambda: float = 1e-4,  # Risk aversion parameter
    sigma: float = 0.30,         # Annualized asset volatility
    eta: float = 2.5e-6          # Temporary market impact coefficient
) -> List[int]:
    """
    Almgren-Chriss Optimal Execution Trajectory:
    Formulates high-volume liquidation / acquisition by balancing market impact against timing risk.

    Trajectory: n_j = (sinh(kappa * (T - t_j)) / sinh(kappa * T)) * totalQty
    where kappa = arcosh(0.5 * (tau^2 * lambda * sigma^2 / eta + 2)) / tau
    """
    if num_steps <= 0:
        return []
    if num_steps == 1:
        return [total_qty]

    t_horizon = 1.0  # Normalized horizon
    tau = t_horizon / num_steps

    # Daily sigma adjustment
    sigma_daily = sigma / math.sqrt(252.0)
    factor = (tau * tau * risk_lambda * sigma_daily * sigma_daily) / eta
    arg = max(1.00001, 0.5 * factor + 1.0)
    kappa = math.acosh(arg) / tau

    sinh_kappa_t = math.sinh(kappa * t_horizon)
    holdings: List[float] = []

    for j in range(num_steps + 1):
        t_j = j * tau
        if sinh_kappa_t > 1e-9:
            remaining_ratio = math.sinh(kappa * (t_horizon - t_j)) / sinh_kappa_t
        else:
            remaining_ratio = 1.0 - t_j / t_horizon
        holdings.append(max(0.0, remaining_ratio * total_qty))

    # Derive slice quantities from differences in remaining holdings
    slices: List[int] = []
    remaining_total = total_qty
    for j in range(num_steps):
        if j == num_steps - 1:
            slices.append(max(1, remaining_total))
            break
        slice_qty = round(holdings[j] - holdings[j + 1])
        clamped_slice = max(1, min(slice_qty, remaining_total - (num_steps - 1 - j)))
        slices.append(clamped_slice)
        remaining_total -= clamped_slice

    return slices


def calculate_pov_slice(
    recent_market_volume: float,
    pov_target_rate: float,
    remaining_order_qty: int,
    max_cap_per_slice: int = 50000
) -> int:
    """
    Calculates dynamic POV (Percentage of Volume) slice:
    algoVolume / (marketVolume + algoVolume) = povTargetRate
    algoVolume = marketVolume * (povTargetRate / (1 - povTargetRate))
    """
    if remaining_order_qty <= 0:
        return 0
    safe_rate = min(0.50, max(0.01, pov_target_rate))
    raw_target = round(recent_market_volume * (safe_rate / (1.0 - safe_rate)))
    target = max(10, min(raw_target, max_cap_per_slice, remaining_order_qty))
    return int(target)


def calculate_micro_price(
    best_bid: float,
    best_ask: float,
    bid_size: int,
    ask_size: int
) -> float:
    """
    Equation 1: Micro-Price (Fair Value of the Order Book)
    P_micro = (P_ask * V_bid + P_bid * V_ask) / (V_bid + V_ask)
    Weights quotes inversely by depth so that larger bid size pulls price towards ask.
    """
    total_size = bid_size + ask_size
    if total_size <= 0:
        return (best_bid + best_ask) / 2.0
    return (best_bid * ask_size + best_ask * bid_size) / total_size


def calculate_weighted_mid_price(
    best_bid: float,
    best_ask: float,
    bid_size: int,
    ask_size: int
) -> float:
    """
    Equation 2: Volume-Weighted Mid-Price (VWMP)
    P_wmid = (P_bid * V_bid + P_ask * V_ask) / (V_bid + V_ask)
    """
    total_size = bid_size + ask_size
    if total_size <= 0:
        return (best_bid + best_ask) / 2.0
    return (best_bid * bid_size + best_ask * ask_size) / total_size


def calculate_multi_level_weighted_mid(
    bids: List[Level2Quote],
    asks: List[Level2Quote],
    levels: int = 5
) -> float:
    """
    Multi-Level Volume-Weighted Mid-Price across top N order book tiers.
    """
    n_bids = min(levels, len(bids))
    n_asks = min(levels, len(asks))
    if n_bids == 0 or n_asks == 0:
        return 0.0

    notional_sum = sum(bids[i].price * bids[i].size for i in range(n_bids)) + \
                   sum(asks[i].price * asks[i].size for i in range(n_asks))
    total_volume = sum(bids[i].size for i in range(n_bids)) + \
                   sum(asks[i].size for i in range(n_asks))

    return notional_sum / total_volume if total_volume > 0 else (bids[0].price + asks[0].price) / 2.0


def calculate_avellaneda_stoikov(
    mid_price: float,
    inventory: int,
    sigma: float = 0.30,
    gamma: float = 0.01,
    kappa: float = 1.5,
    time_remaining_ratio: float = 1.0,
    base_spread_dollars: float = 0.02
) -> AvellanedaStoikovQuotes:
    """
    Equation 3: Avellaneda-Stoikov Framework (Inventory & Quote Sizing)
    - Reservation Price: r(s, q, t) = s - q * gamma * sigma^2 * (T - t)
    - Optimal Spread: delta = gamma * sigma^2 * (T - t) + (2 / gamma) * ln(1 + gamma / kappa)
    - Optimal Ask: r_a = r + (1 / gamma) * ln(1 + gamma / kappa)
    - Optimal Bid: r_b = r - (1 / gamma) * ln(1 + gamma / kappa)
    """
    safe_time = max(0.01, min(1.0, time_remaining_ratio))
    safe_gamma = max(0.0001, gamma)
    safe_kappa = max(0.01, kappa)
    safe_sigma = max(0.01, sigma)

    # Reservation Price
    inventory_penalty = inventory * safe_gamma * (safe_sigma ** 2) * safe_time
    reservation_price = mid_price - inventory_penalty

    # Optimal Spread
    liquidity_spread_term = (2.0 / safe_gamma) * math.log(1.0 + safe_gamma / safe_kappa)
    inventory_risk_spread_term = safe_gamma * (safe_sigma ** 2) * safe_time
    optimal_total_spread = max(base_spread_dollars, inventory_risk_spread_term + liquidity_spread_term)
    half_spread = optimal_total_spread / 2.0

    optimal_bid = reservation_price - half_spread
    optimal_ask = reservation_price + half_spread

    # Quote Sizing
    base_size = 1000
    inventory_skew_factor = math.tanh(inventory / 50.0)
    recommended_bid_size = max(100, round(base_size * (1.0 - inventory_skew_factor * 0.75)))
    recommended_ask_size = max(100, round(base_size * (1.0 + inventory_skew_factor * 0.75)))

    inventory_skew_dollars = reservation_price - mid_price
    inventory_skew_bps = (inventory_skew_dollars / mid_price) * 10000.0

    return AvellanedaStoikovQuotes(
        reservation_price=round(reservation_price, 4),
        optimal_bid=round(optimal_bid, 4),
        optimal_ask=round(optimal_ask, 4),
        spread=round(optimal_total_spread, 4),
        half_spread=round(half_spread, 4),
        inventory_skew_dollars=round(inventory_skew_dollars, 4),
        inventory_skew_bps=round(inventory_skew_bps, 2),
        recommended_bid_size=int(recommended_bid_size),
        recommended_ask_size=int(recommended_ask_size)
    )



def calculate_market_impact(
    slice_qty: int,
    available_depth: float,
    base_spread_bps: float,
    urgency: UrgencyType = 'NEUTRAL'
) -> Tuple[float, float, float]:
    """
    Real-world market impact modeling:
    Temporary impact: I_temp = gamma * sigma * sqrt(Q / ADV)
    Permanent impact: I_perm = alpha * (Q / ADV)
    Returns: (temporary_impact_bps, permanent_impact_bps, total_slippage_bps)
    """
    depth_ratio = slice_qty / max(100.0, available_depth)
    sqrt_impact = math.sqrt(max(0.001, depth_ratio)) * 4.2

    urgency_multiplier = 1.6 if urgency == 'AGGRESSIVE' else 0.6 if urgency == 'PASSIVE' else 1.0

    temp_impact = min(80.0, sqrt_impact * urgency_multiplier + (base_spread_bps * 0.4))
    perm_impact = min(30.0, temp_impact * 0.35)
    total_slippage = temp_impact + perm_impact * 0.5

    return (
        round(temp_impact, 2),
        round(perm_impact, 2),
        round(total_slippage, 2)
    )


def evaluate_circuit_breakers(
    config: AlgoConfig,
    current_spread_bps: float,
    current_price: float,
    arrival_price: float,
    last_slippage_bps: float
) -> Dict[str, Any]:
    """
    Evaluates automated circuit breakers.
    NOTE: If config.circuit_breakers_enabled is False, this bypasses ALL checks!
    """
    if not config.circuit_breakers_enabled:
        return {'triggered': False}

    # Check spread blowout
    if current_spread_bps > config.max_spread_bps_halt:
        return {
            'triggered': True,
            'reason': f"Spread blown out to {current_spread_bps:.1f} bps (limit: {config.max_spread_bps_halt:.1f} bps). Liquidity dried up."
        }

    # Check slippage threshold
    if last_slippage_bps > config.max_slippage_bps:
        return {
            'triggered': True,
            'reason': f"Slippage on recent slice hit {last_slippage_bps:.1f} bps (limit: {config.max_slippage_bps:.1f} bps)."
        }

    # Check limit price collar
    if config.limit_price is not None:
        if config.side == 'BUY' and current_price > config.limit_price:
            return {
                'triggered': True,
                'reason': f"Market price ${current_price:.2f} crossed above BUY limit collar ${config.limit_price:.2f}."
            }
        if config.side == 'SELL' and current_price < config.limit_price:
            return {
                'triggered': True,
                'reason': f"Market price ${current_price:.2f} dropped below SELL limit collar ${config.limit_price:.2f}."
            }

    return {'triggered': False}


def check_auto_exit_triggers(
    side: OrderSide,
    unrealized_pnl_pct: float,
    config: AlgoConfig
) -> Dict[str, Any]:
    """
    Bracket auto-exit evaluation (Take-Profit & Stop-Loss).
    """
    if not config.auto_exit_enabled:
        return {'triggered': False}

    if config.take_profit_pct is not None and unrealized_pnl_pct >= config.take_profit_pct:
        return {
            'triggered': True,
            'type': 'TAKE_PROFIT',
            'reason': f"Automated Take-Profit reached at +{unrealized_pnl_pct:.2f}% (target: +{config.take_profit_pct:.1f}%). Auto-liquidation activated."
        }

    if config.stop_loss_pct is not None and unrealized_pnl_pct <= config.stop_loss_pct:
        return {
            'triggered': True,
            'type': 'STOP_LOSS',
            'reason': f"Automated Stop-Loss triggered at {unrealized_pnl_pct:.2f}% (limit: {config.stop_loss_pct:.1f}%). Auto-liquidation activated."
        }

    return {'triggered': False}


def generate_level2_book(
    mid_price: float,
    spread_bps: float,
    depth_levels: int = 8
) -> OrderBook:
    """
    Generates synthetic realistic institutional Level-2 Order Book.
    """
    half_spread = (mid_price * (spread_bps / 10000.0)) / 2.0
    best_bid = round(mid_price - half_spread, 2)
    best_ask = round(mid_price + half_spread, 2)

    bids: List[Level2Quote] = []
    asks: List[Level2Quote] = []

    cum_bid = 0
    cum_ask = 0

    for i in range(depth_levels):
        bid_p = round(best_bid - (i * 0.05), 2)
        ask_p = round(best_ask + (i * 0.05), 2)

        bid_s = round(500 + random.random() * 2500 + i * 400)
        ask_s = round(500 + random.random() * 2500 + i * 400)

        cum_bid += bid_s
        cum_ask += ask_s

        bids.append(Level2Quote(
            price=bid_p,
            size=bid_s,
            orders=max(1, round(bid_s / 250)),
            cum_size=cum_bid
        ))
        asks.append(Level2Quote(
            price=ask_p,
            size=ask_s,
            orders=max(1, round(ask_s / 250)),
            cum_size=cum_ask
        ))

    micro_price = calculate_micro_price(best_bid, best_ask, bids[0].size, asks[0].size)
    spread_dollars = round(best_ask - best_bid, 2)
    calc_spread_bps = round(((spread_dollars / mid_price) * 10000.0), 2)

    return OrderBook(
        bids=bids,
        asks=asks,
        mid_price=mid_price,
        micro_price=round(micro_price, 2),
        spread_dollars=spread_dollars,
        spread_bps=calc_spread_bps,
        timestamp=random.random()
    )


def calculate_tca_metrics(
    arrival_price: float,
    current_price: float,
    side: OrderSide,
    slices: List[OrderSlice],
    market_vwap: float,
    total_qty: int
) -> TCAMetrics:
    """
    Calculates institutional Transaction Cost Analysis (TCA) metrics.
    """
    executed = [s for s in slices if s.status == 'FILLED']
    executed_qty = sum(s.filled_quantity for s in executed)

    if executed_qty == 0:
        return TCAMetrics(
            arrival_price=arrival_price,
            current_price=current_price,
            executed_quantity=0,
            total_quantity=total_qty,
            progress_pct=0.0,
            executed_avg_price=arrival_price,
            market_vwap=market_vwap,
            executed_vwap=arrival_price,
            vwap_alpha_bps=0.0,
            implementation_shortfall_dollars=0.0,
            implementation_shortfall_bps=0.0,
            total_slippage_dollars=0.0,
            total_slippage_bps=0.0,
            effective_spread_bps=0.0,
            realized_market_impact_bps=0.0,
            unrealized_pnl_dollars=0.0,
            unrealized_pnl_pct=0.0,
            position_notional_dollars=0.0,
            algo_savings_dollars=0.0
        )

    total_notional = sum(s.filled_quantity * s.executed_price for s in executed)
    executed_avg_price = total_notional / executed_qty
    executed_vwap = executed_avg_price

    price_diff = (executed_avg_price - arrival_price) if side == 'BUY' else (arrival_price - executed_avg_price)
    implementation_shortfall_dollars = price_diff * executed_qty
    implementation_shortfall_bps = (price_diff / arrival_price) * 10000.0

    vwap_diff = (market_vwap - executed_vwap) if side == 'BUY' else (executed_vwap - market_vwap)
    vwap_alpha_bps = (vwap_diff / market_vwap) * 10000.0

    avg_slippage_bps = sum(s.slippage_bps * s.filled_quantity for s in executed) / executed_qty
    total_slippage_dollars = (avg_slippage_bps / 10000.0) * total_notional
    avg_impact_bps = sum(s.market_impact_bps * s.filled_quantity for s in executed) / executed_qty

    pnl_per_share = (current_price - executed_avg_price) if side == 'BUY' else (executed_avg_price - current_price)
    unrealized_pnl_dollars = pnl_per_share * executed_qty
    unrealized_pnl_pct = (pnl_per_share / executed_avg_price) * 100.0
    position_notional_dollars = executed_qty * current_price

    estimated_naive_impact_bps = min(85.0, avg_slippage_bps * 3.4 + 12.0)
    algo_savings_bps = max(0.0, estimated_naive_impact_bps - avg_slippage_bps)
    algo_savings_dollars = (algo_savings_bps / 10000.0) * total_notional

    return TCAMetrics(
        arrival_price=arrival_price,
        current_price=current_price,
        executed_quantity=executed_qty,
        total_quantity=total_qty,
        progress_pct=min(100.0, (executed_qty / total_qty) * 100.0),
        executed_avg_price=round(executed_avg_price, 3),
        market_vwap=round(market_vwap, 3),
        executed_vwap=round(executed_vwap, 3),
        vwap_alpha_bps=round(vwap_alpha_bps, 2),
        implementation_shortfall_dollars=round(implementation_shortfall_dollars, 2),
        implementation_shortfall_bps=round(implementation_shortfall_bps, 2),
        total_slippage_dollars=round(total_slippage_dollars, 2),
        total_slippage_bps=round(avg_slippage_bps, 2),
        effective_spread_bps=round(avg_slippage_bps * 0.8, 2),
        realized_market_impact_bps=round(avg_impact_bps, 2),
        unrealized_pnl_dollars=round(unrealized_pnl_dollars, 2),
        unrealized_pnl_pct=round(unrealized_pnl_pct, 2),
        position_notional_dollars=round(position_notional_dollars, 2),
        algo_savings_dollars=round(algo_savings_dollars, 2)
    )
