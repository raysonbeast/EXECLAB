# ExecLab Python Algorithmic Trading Engine

Production-grade Python 3 implementation of the institutional execution engine with 100% mathematical fidelity to the TypeScript system.

## Key Features & Models
- **TWAP Schedule**: Equal-slice distribution with anti-gaming jitter (`[-jitter, +jitter]`) and exact quantity conservation.
- **VWAP Volume Smile**: Quadratic U-curve model $u(x) = 4(x-0.5)^2 + 0.35 + 0.45e^{-8x} + 0.55e^{-8(1-x)}$ allocating volume to market open and closing crosses.
- **Almgren-Chriss Optimal Liquidation**: Hyperbolic trajectory balancing market impact against timing risk:
  $$\kappa = \frac{1}{\tau}\operatorname{arcosh}\left(\frac{\tau^2 \lambda \sigma^2}{2\eta} + 1\right), \quad n_j = \frac{\sinh(\kappa(T - t_j))}{\sinh(\kappa T)} Q$$
- **Dynamic POV (Percentage of Volume)**: $\text{AlgoVolume} = \text{MarketVolume} \times \frac{\text{POV}}{1 - \text{POV}}$.
- **Circuit Breaker Master Bypass**: Setting `circuit_breakers_enabled = False` bypasses spread blowout checks, slippage limits, and collar price bounds completely.
- **Micro-Price & Order Book**: Weights order book depths: $P_{\text{micro}} = \frac{P_{\text{bid}} S_{\text{ask}} + P_{\text{ask}} S_{\text{bid}}}{S_{\text{bid}} + S_{\text{ask}}}$.
- **Persistent Paper Account**: Saves to `paper_account.json` (configurable via `EXECLAB_PAPER_ACCOUNT_FILE`), tracking cash balance, weighted average cost basis, open inventory, and realized P&L.
- **Real-Time Market Data**: Zero-dependency live quote connector for NYSE, NASDAQ, S&P 500, ETFs, and Crypto via configurable `MARKET_DATA_API_BASE_URL` and `MARKET_DATA_ALLOWED_HOSTS`.

## Quick Start
```bash
# Run unit tests
python3 python_trading_engine/test_algo.py

# Execute high-volume order with live real-time market data
python3 python_trading_engine/main.py --symbol AAPL --side BUY --strategy vwap --qty 10000

# Execute with Circuit Breakers turned off completely
python3 python_trading_engine/main.py --symbol NVDA --side BUY --strategy almgren-chriss --qty 50000 --turn-off-breakers

# Output JSON for API / subprocess integration
python3 python_trading_engine/main.py --symbol SPY --side BUY --strategy twap --qty 5000 --json
```
