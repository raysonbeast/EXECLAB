/**
 * ExecLab C++ Execution Engine - Main Runnable Demonstration
 */

#include "algo_engine.hpp"
#include <iostream>
#include <iomanip>

int main() {
    std::cout << "========================================================\n";
    std::cout << "  EXECLAB C++ HIGH-VOLUME TRADING ENGINE\n";
    std::cout << "========================================================\n\n";

    execlab::AlgoConfig config;
    config.symbol = "NVDA";
    config.side = execlab::OrderSide::BUY;
    config.strategy = execlab::StrategyType::VWAP;
    config.totalQuantity = 50000;
    config.circuitBreakersEnabled = false; // Turn off circuit breakers test

    std::cout << "Configured Order: " << config.symbol << " " 
              << (config.side == execlab::OrderSide::BUY ? "BUY" : "SELL") << " "
              << config.totalQuantity << " shares\n";
    std::cout << "Circuit Breakers Master Toggle: " 
              << (config.circuitBreakersEnabled ? "ACTIVE (ON)" : "TURNED OFF (BYPASSED)") << "\n\n";

    // 1. Calculate VWAP schedule
    int numSlices = 10;
    std::vector<int64_t> slices = execlab::calculateVwapSchedule(config.totalQuantity, numSlices);
    
    std::cout << "Calculated " << slices.size() << " VWAP slices:\n";
    int64_t cumShares = 0;
    for (size_t i = 0; i < slices.size(); ++i) {
        cumShares += slices[i];
        std::cout << "  Slice #" << std::setw(2) << (i + 1) << ": " 
                  << std::setw(6) << slices[i] << " shares  (Cumulative: " 
                  << std::setw(6) << cumShares << ")\n";
    }

    // 2. Almgren-Chriss comparison
    std::vector<int64_t> acSlices = execlab::calculateAlmgrenChrissTrajectory(config.totalQuantity, numSlices, 1e-4);
    std::cout << "\nAlmgren-Chriss Optimal Trajectory Comparison:\n";
    for (size_t i = 0; i < acSlices.size(); ++i) {
        std::cout << "  Step #" << std::setw(2) << (i + 1) << ": " << std::setw(6) << acSlices[i] << " shares\n";
    }

    // 3. Market impact simulation
    double tempImpact, permImpact, slippage;
    execlab::calculateMarketImpact(slices[0], 5000.0, 3.5, execlab::UrgencyType::NEUTRAL, tempImpact, permImpact, slippage);
    std::cout << "\nSimulated Market Impact for Slice #1 (" << slices[0] << " shares):\n";
    std::cout << "  Temporary Impact: " << tempImpact << " bps\n";
    std::cout << "  Permanent Impact: " << permImpact << " bps\n";
    std::cout << "  Total Slippage:   " << slippage << " bps\n";

    // 4. Circuit breaker bypass verification
    auto cb = execlab::evaluateCircuitBreakers(config, 85.0, 145.0, 140.0, 30.0);
    std::cout << "  Circuit Breaker Check (with bypass): " 
              << (cb.triggered ? "TRIGGERED (HALT)" : "PASSED (EXECUTE)") << "\n\n";

    std::cout << "========================================================\n";
    return 0;
}
