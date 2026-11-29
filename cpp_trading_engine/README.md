# ExecLab C++20 Algorithmic Trading Engine

Ultra-low latency, zero-dependency C++20 implementation of institutional high-volume execution strategies.

## Files
- `algo_engine.hpp`: Header-only library containing all mathematical models (TWAP, VWAP, Almgren-Chriss, POV, Micro-Price, Square-Root Market Impact, Circuit Breakers with Master Bypass).
- `main.cpp`: Executable demonstration of order slicing, market impact simulation, and circuit breaker bypass.

## Compilation
Requires a C++20 compliant compiler (`g++ 10+`, `clang++ 11+`, or `MSVC 2019+`):
```bash
g++ -std=c++20 -O3 -Wall -Wextra main.cpp -o algo_engine
./algo_engine
```
