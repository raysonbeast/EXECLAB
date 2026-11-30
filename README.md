# ExecLab — High-Volume Algorithmic Execution Terminal

Institutional-grade execution algorithm terminal and quantitative research workbench with **TypeScript / React**, **Python 3**, and **C++20** engine parity.

## Features

- **Execution Algorithms**: TWAP (anti-predatory jitter), VWAP (intraday volume U-curve), Almgren-Chriss optimal liquidation, dynamic POV (Percentage of Volume), Iceberg, and Liquidity Sniper.
- **Quantitative Microstructure Models**:
  - Micro-Price (order-book queue imbalance fair value)
  - Volume-Weighted Mid-Price (single & multi-level depth)
  - Avellaneda-Stoikov market-making reservation price & inventory-skewed quote sizing
- **Custom Formula Studio**: Safe mathematical expression evaluator (no dynamic code execution) with multi-language export (Python 3, C++20, TypeScript).
- **Risk & Circuit Breakers**: Spread blowout detection, slippage limits, price collar bounds, automated take-profit/stop-loss exits, and a master bypass toggle.
- **Persistent Paper Trading**: Tracks cash balance, blended weighted-average cost basis, open inventory, and realized/unrealized P&L.
- **Live Market Data Proxy**: Server-side market tape connector supporting NYSE, NASDAQ, S&P 500, ETFs, and Crypto tickers.

## Setup & Configuration

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` if you want to customize `PORT`, `HOST`, `MARKET_DATA_API_BASE_URL`, `MARKET_DATA_ALLOWED_HOSTS`, `PYTHON_BIN`, or `EXECLAB_PAPER_ACCOUNT_FILE`. Never commit `.env` or any real API keys/credentials.

3. Run the development server:
   ```bash
   npm run dev
   ```

4. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Testing

- **TypeScript Engine & Paper Account Tests**:
  ```bash
  npx tsx --test src/algo/engine.test.ts src/algo/paperAccount.test.ts
  ```
- **Python Engine Unit Tests**:
  ```bash
  python3 python_trading_engine/test_algo.py
  ```
- **C++20 Standalone Engine**:
  ```bash
  g++ -std=c++20 -O3 -Wall -Wextra cpp_trading_engine/main.cpp -o cpp_trading_engine/algo_engine
  ./cpp_trading_engine/algo_engine
  ```
