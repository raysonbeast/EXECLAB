"""
Trading Algorithm Engine - Python Types & Data Structures
100% 1-to-1 parity with TypeScript definitions.
"""

from dataclasses import dataclass, field
from typing import List, Optional, Dict, Literal
import time

StrategyType = Literal['twap', 'vwap', 'pov', 'almgren-chriss', 'iceberg', 'sniper']
OrderSide = Literal['BUY', 'SELL']
ExecutionStatus = Literal['IDLE', 'RUNNING', 'PAUSED', 'HALTED_CIRCUIT_BREAKER', 'COMPLETED', 'CANCELED']
VenueRouting = Literal['SMART_SOR', 'DARK_POOL', 'LIT_PRIMARY', 'INTERNALIZER']
UrgencyType = Literal['PASSIVE', 'NEUTRAL', 'AGGRESSIVE']

@dataclass
class TradableAsset:
    symbol: str
    name: str
    asset_class: Literal['EQUITY', 'CRYPTO', 'FX']
    current_price: float
    tick_size: float
    avg_daily_volume: float
    intraday_volatility: float  # annualized or daily sigma
    spread_bps: float

@dataclass
class AlgoConfig:
    symbol: str
    side: OrderSide
    strategy: StrategyType
    total_quantity: int
    duration_seconds: int = 180
    slice_interval_seconds: int = 5
    limit_price: Optional[float] = None
    pov_target_rate: float = 0.15  # e.g. 15% POV
    jitter_pct: float = 0.10       # 0 - 30% anti-predatory frontrunning randomization
    risk_aversion_lambda: float = 1e-4  # Almgren-Chriss risk aversion
    iceberg_display_qty: int = 2000     # visible tip
    venue: VenueRouting = 'SMART_SOR'
    max_slippage_bps: float = 25.0      # circuit breaker threshold
    max_spread_bps_halt: float = 30.0   # circuit breaker threshold
    urgency: UrgencyType = 'NEUTRAL'
    circuit_breakers_enabled: bool = True  # Master toggle to turn off/on all circuit breakers
    # Automated Bracket / Exit Rules
    auto_exit_enabled: bool = False
    take_profit_pct: Optional[float] = None  # e.g. +2.0%
    stop_loss_pct: Optional[float] = None    # e.g. -1.5%
    auto_exit_strategy: Optional[StrategyType] = 'vwap'

@dataclass
class OrderSlice:
    id: str
    slice_index: int
    total_slices: int
    scheduled_time: float
    quantity: int
    filled_quantity: int
    target_price: float
    executed_price: float
    slippage_bps: float
    market_impact_bps: float
    venue: VenueRouting
    status: Literal['PENDING', 'EXECUTING', 'FILLED', 'SKIPPED', 'CANCELED']
    timestamp: str
    notes: Optional[str] = None
    current_pnl_dollars: Optional[float] = None
    current_pnl_pct: Optional[float] = None

@dataclass
class Level2Quote:
    price: float
    size: int
    orders: int
    cum_size: int

@dataclass
class OrderBook:
    bids: List[Level2Quote]
    asks: List[Level2Quote]
    mid_price: float
    micro_price: float
    spread_dollars: float
    spread_bps: float
    timestamp: float

@dataclass
class TCAMetrics:
    arrival_price: float
    current_price: float
    executed_quantity: int
    total_quantity: int
    progress_pct: float
    executed_avg_price: float
    market_vwap: float
    executed_vwap: float
    vwap_alpha_bps: float
    implementation_shortfall_dollars: float
    implementation_shortfall_bps: float
    total_slippage_dollars: float
    total_slippage_bps: float
    effective_spread_bps: float
    realized_market_impact_bps: float
    unrealized_pnl_dollars: float
    unrealized_pnl_pct: float
    position_notional_dollars: float
    algo_savings_dollars: float

@dataclass
class AvellanedaStoikovQuotes:
    reservation_price: float
    optimal_bid: float
    optimal_ask: float
    spread: float
    half_spread: float
    inventory_skew_dollars: float
    inventory_skew_bps: float
    recommended_bid_size: int
    recommended_ask_size: int

