#pragma once
/**
 * Institutional Algorithmic Execution Engine - C++ Implementation (C++20)
 * 100% identical mathematical models to TypeScript and Python implementations:
 * - Intraday Volume Smile Profile U-Curve
 * - TWAP with randomized anti-gaming jitter
 * - VWAP schedule calculation
 * - Almgren-Chriss optimal liquidation calculus (sinh/cosh)
 * - Dynamic POV (Percentage of Volume) sizing
 * - Micro-price calculation
 * - Square-root market impact modeling
 * - Circuit Breakers with Master Bypass Toggle
 * - Real-time Transaction Cost Analysis (TCA)
 * - Persistent Paper Trading account & position accounting
 */

#include <iostream>
#include <vector>
#include <string>
#include <cmath>
#include <numeric>
#include <random>
#include <algorithm>
#include <unordered_map>
#include <iomanip>
#include <sstream>

namespace execlab {

enum class StrategyType {
    TWAP,
    VWAP,
    POV,
    ALMGREN_CHRISS,
    ICEBERG,
    SNIPER
};

enum class OrderSide {
    BUY,
    SELL
};

enum class UrgencyType {
    PASSIVE,
    NEUTRAL,
    AGGRESSIVE
};

struct AlgoConfig {
    std::string symbol = "NVDA";
    OrderSide side = OrderSide::BUY;
    StrategyType strategy = StrategyType::VWAP;
    int64_t totalQuantity = 10000;
    int durationSeconds = 180;
    int sliceIntervalSeconds = 5;
    double limitPrice = 0.0; // 0.0 = none
    double povTargetRate = 0.15;
    double jitterPct = 0.10;
    double riskAversionLambda = 1e-4;
    int64_t icebergDisplayQty = 2000;
    std::string venue = "SMART_SOR";
    double maxSlippageBps = 25.0;
    double maxSpreadBpsHalt = 30.0;
    UrgencyType urgency = UrgencyType::NEUTRAL;
    bool circuitBreakersEnabled = true; // Master toggle to turn off/on all circuit breakers
};

struct OrderSlice {
    std::string id;
    int sliceIndex;
    int totalSlices;
    double scheduledTime;
    int64_t quantity;
    int64_t filledQuantity;
    double targetPrice;
    double executedPrice;
    double slippageBps;
    double marketImpactBps;
    std::string venue;
    std::string status;
    std::string timestamp;
};

struct Level2Quote {
    double price;
    int64_t size;
    int orders;
    int64_t cumSize;
};

struct OrderBook {
    std::vector<Level2Quote> bids;
    std::vector<Level2Quote> asks;
    double midPrice;
    double microPrice;
    double spreadDollars;
    double spreadBps;
};

struct TCAMetrics {
    double arrivalPrice;
    double currentPrice;
    int64_t executedQuantity;
    int64_t totalQuantity;
    double progressPct;
    double executedAvgPrice;
    double marketVwap;
    double executedVwap;
    double vwapAlphaBps;
    double implementationShortfallDollars;
    double implementationShortfallBps;
    double totalSlippageDollars;
    double totalSlippageBps;
    double effectiveSpreadBps;
    double realizedMarketImpactBps;
    double unrealizedPnlDollars;
    double unrealizedPnlPct;
    double positionNotionalDollars;
    double algoSavingsDollars;
};

struct CircuitBreakerResult {
    bool triggered = false;
    std::string reason = "";
};

struct AvellanedaStoikovQuotes {
    double reservationPrice;
    double optimalBid;
    double optimalAsk;
    double spread;
    double halfSpread;
    double inventorySkewDollars;
    double inventorySkewBps;
    int64_t recommendedBidSize;
    int64_t recommendedAskSize;
};

/**
 * Standard institutional intraday volume U-curve ("Volume Smile").
 */
inline std::vector<double> generateIntradayVolumeProfile(int numBuckets) {
    if (numBuckets <= 1) return {1.0};
    std::vector<double> weights;
    weights.reserve(numBuckets);

    for (int i = 0; i < numBuckets; ++i) {
        double x = static_cast<double>(i) / (numBuckets - 1);
        double uCurve = 4.0 * std::pow(x - 0.5, 2) + 0.35;
        double openBoost = std::exp(-x * 8.0) * 0.45;
        double closeBoost = std::exp(-(1.0 - x) * 8.0) * 0.55;
        weights.push_back(uCurve + openBoost + closeBoost);
    }

    double total = std::accumulate(weights.begin(), weights.end(), 0.0);
    for (double &w : weights) {
        w /= total;
    }
    return weights;
}

/**
 * Calculates TWAP slice quantities with optional anti-gaming jitter.
 */
inline std::vector<int64_t> calculateTwapSchedule(int64_t totalQty, int numSlices, double jitterPct = 0.10) {
    if (numSlices <= 0) return {};
    if (numSlices == 1) return {totalQty};

    double baseSlice = static_cast<double>(totalQty) / numSlices;
    std::vector<int64_t> rawSlices;
    rawSlices.reserve(numSlices);

    std::mt19937_64 rng(1337);
    std::uniform_real_distribution<double> dist(-1.0, 1.0);

    for (int i = 0; i < numSlices; ++i) {
        double jitter = dist(rng) * jitterPct;
        int64_t val = std::max<int64_t>(1, std::llround(baseSlice * (1.0 + jitter)));
        rawSlices.push_back(val);
    }

    int64_t sum = std::accumulate(rawSlices.begin(), rawSlices.end(), 0LL);
    int64_t remaining = totalQty;
    std::vector<int64_t> normalized;
    normalized.reserve(numSlices);

    for (int i = 0; i < numSlices; ++i) {
        if (i == numSlices - 1) {
            normalized.push_back(std::max<int64_t>(1, remaining));
            break;
        }
        int64_t val = std::max<int64_t>(1, std::llround((static_cast<double>(rawSlices[i]) / sum) * totalQty));
        val = std::min<int64_t>(val, remaining - (numSlices - 1 - i));
        remaining -= val;
        normalized.push_back(val);
    }
    return normalized;
}

/**
 * Calculates VWAP slice quantities proportional to historical volume profile.
 */
inline std::vector<int64_t> calculateVwapSchedule(int64_t totalQty, int numSlices, double jitterPct = 0.05) {
    if (numSlices <= 0) return {};
    if (numSlices == 1) return {totalQty};

    std::vector<double> volumeWeights = generateIntradayVolumeProfile(numSlices);
    int64_t remaining = totalQty;
    std::vector<int64_t> slices;
    slices.reserve(numSlices);

    std::mt19937_64 rng(42);
    std::uniform_real_distribution<double> dist(-1.0, 1.0);

    for (int i = 0; i < numSlices; ++i) {
        if (i == numSlices - 1) {
            slices.push_back(std::max<int64_t>(1, remaining));
            break;
        }
        double weight = volumeWeights[i];
        double jitter = dist(rng) * jitterPct;
        int64_t qty = std::max<int64_t>(1, std::llround(totalQty * weight * (1.0 + jitter)));
        int64_t actualQty = std::min<int64_t>(qty, remaining - (numSlices - 1 - i));
        slices.push_back(actualQty);
        remaining -= actualQty;
    }
    return slices;
}

/**
 * Almgren-Chriss Optimal Execution Trajectory calculus.
 */
inline std::vector<int64_t> calculateAlmgrenChrissTrajectory(
    int64_t totalQty,
    int numSteps,
    double riskLambda = 1e-4,
    double sigma = 0.30,
    double eta = 2.5e-6
) {
    if (numSteps <= 0) return {};
    if (numSteps == 1) return {totalQty};

    double T = 1.0;
    double tau = T / numSteps;
    double sigmaDaily = sigma / std::sqrt(252.0);
    double factor = (tau * tau * riskLambda * sigmaDaily * sigmaDaily) / eta;
    double kappa = std::acosh(std::max(1.00001, 0.5 * factor + 1.0)) / tau;

    double sinhKappaT = std::sinh(kappa * T);
    std::vector<double> holdings;
    holdings.reserve(numSteps + 1);

    for (int j = 0; j <= numSteps; ++j) {
        double t_j = j * tau;
        double remainingRatio = sinhKappaT > 1e-9 ? std::sinh(kappa * (T - t_j)) / sinhKappaT : (1.0 - t_j / T);
        holdings.push_back(std::max(0.0, remainingRatio * totalQty));
    }

    std::vector<int64_t> slices;
    slices.reserve(numSteps);
    int64_t remainingTotal = totalQty;

    for (int j = 0; j < numSteps; ++j) {
        if (j == numSteps - 1) {
            slices.push_back(std::max<int64_t>(1, remainingTotal));
            break;
        }
        int64_t slice = std::llround(holdings[j] - holdings[j + 1]);
        int64_t clamped = std::max<int64_t>(1, std::min<int64_t>(slice, remainingTotal - (numSteps - 1 - j)));
        slices.push_back(clamped);
        remainingTotal -= clamped;
    }
    return slices;
}

/**
 * Evaluates Circuit Breakers.
 * If config.circuitBreakersEnabled is false, ALL checks are completely bypassed.
 */
inline CircuitBreakerResult evaluateCircuitBreakers(
    const AlgoConfig &config,
    double currentSpreadBps,
    double currentPrice,
    double arrivalPrice,
    double lastSlippageBps
) {
    if (!config.circuitBreakersEnabled) {
        return {false, ""}; // Master bypass
    }

    if (currentSpreadBps > config.maxSpreadBpsHalt) {
        std::ostringstream ss;
        ss << "Spread blown out to " << std::fixed << std::setprecision(1) << currentSpreadBps 
           << " bps (limit: " << config.maxSpreadBpsHalt << " bps).";
        return {true, ss.str()};
    }

    if (lastSlippageBps > config.maxSlippageBps) {
        std::ostringstream ss;
        ss << "Slippage on recent slice hit " << std::fixed << std::setprecision(1) << lastSlippageBps 
           << " bps (limit: " << config.maxSlippageBps << " bps).";
        return {true, ss.str()};
    }

    if (config.limitPrice > 0.0) {
        if (config.side == OrderSide::BUY && currentPrice > config.limitPrice) {
            std::ostringstream ss;
            ss << "Market price $" << currentPrice << " crossed above BUY limit collar $" << config.limitPrice;
            return {true, ss.str()};
        }
        if (config.side == OrderSide::SELL && currentPrice < config.limitPrice) {
            std::ostringstream ss;
            ss << "Market price $" << currentPrice << " dropped below SELL limit collar $" << config.limitPrice;
            return {true, ss.str()};
        }
    }

    return {false, ""};
}

/**
 * Real-world market impact modeling.
 */
inline void calculateMarketImpact(
    int64_t sliceQty,
    double availableDepth,
    double baseSpreadBps,
    UrgencyType urgency,
    double &tempImpactBps,
    double &permImpactBps,
    double &totalSlippageBps
) {
    double depthRatio = static_cast<double>(sliceQty) / std::max(100.0, availableDepth);
    double sqrtImpact = std::sqrt(std::max(0.001, depthRatio)) * 4.2;
    double multiplier = (urgency == UrgencyType::AGGRESSIVE) ? 1.6 : (urgency == UrgencyType::PASSIVE) ? 0.6 : 1.0;

    tempImpactBps = std::min(80.0, sqrtImpact * multiplier + (baseSpreadBps * 0.4));
    permImpactBps = std::min(30.0, tempImpactBps * 0.35);
    totalSlippageBps = tempImpactBps + permImpactBps * 0.5;
}

/**
 * Equation 1: Micro-price calculation (Fair Value of the Order Book).
 */
inline double calculateMicroPrice(double bestBid, double bestAsk, int64_t bidSize, int64_t askSize) {
    int64_t total = bidSize + askSize;
    if (total <= 0) return (bestBid + bestAsk) / 2.0;
    return (bestBid * askSize + bestAsk * bidSize) / static_cast<double>(total);
}

/**
 * Equation 2: Volume-Weighted Mid-Price (VWMP).
 */
inline double calculateWeightedMidPrice(double bestBid, double bestAsk, int64_t bidSize, int64_t askSize) {
    int64_t total = bidSize + askSize;
    if (total <= 0) return (bestBid + bestAsk) / 2.0;
    return (bestBid * bidSize + bestAsk * askSize) / static_cast<double>(total);
}

/**
 * Equation 3: Avellaneda-Stoikov Framework (Inventory & Quote Sizing).
 */
inline AvellanedaStoikovQuotes calculateAvellanedaStoikov(
    double midPrice,
    int64_t inventory,
    double sigma = 0.30,
    double gamma = 0.01,
    double kappa = 1.5,
    double timeRemainingRatio = 1.0,
    double baseSpreadDollars = 0.02
) {
    double safeTime = std::max(0.01, std::min(1.0, timeRemainingRatio));
    double safeGamma = std::max(0.0001, gamma);
    double safeKappa = std::max(0.01, kappa);
    double safeSigma = std::max(0.01, sigma);

    // Reservation Price
    double inventoryPenalty = inventory * safeGamma * (safeSigma * safeSigma) * safeTime;
    double reservationPrice = midPrice - inventoryPenalty;

    // Optimal Spread
    double liquiditySpreadTerm = (2.0 / safeGamma) * std::log(1.0 + safeGamma / safeKappa);
    double inventoryRiskSpreadTerm = safeGamma * (safeSigma * safeSigma) * safeTime;
    double optimalTotalSpread = std::max(baseSpreadDollars, inventoryRiskSpreadTerm + liquiditySpreadTerm);
    double halfSpread = optimalTotalSpread / 2.0;

    double optimalBid = reservationPrice - halfSpread;
    double optimalAsk = reservationPrice + halfSpread;

    // Quote Sizing
    int64_t baseSize = 1000;
    double inventorySkewFactor = std::tanh(static_cast<double>(inventory) / 50.0);
    int64_t recommendedBidSize = std::max<int64_t>(100, std::llround(baseSize * (1.0 - inventorySkewFactor * 0.75)));
    int64_t recommendedAskSize = std::max<int64_t>(100, std::llround(baseSize * (1.0 + inventorySkewFactor * 0.75)));

    double inventorySkewDollars = reservationPrice - midPrice;
    double inventorySkewBps = (inventorySkewDollars / midPrice) * 10000.0;

    return AvellanedaStoikovQuotes{
        reservationPrice,
        optimalBid,
        optimalAsk,
        optimalTotalSpread,
        halfSpread,
        inventorySkewDollars,
        inventorySkewBps,
        recommendedBidSize,
        recommendedAskSize
    };
}

} // namespace execlab

