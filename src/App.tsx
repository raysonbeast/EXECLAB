/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { 
  AlgoConfig, 
  ExecutionMetrics, 
  ExecutionStatus, 
  ExecutionTrajectoryPoint, 
  MarketTick, 
  OrderBook, 
  OrderSlice, 
  TradableAsset 
} from './algo/types';
import { 
  calculateAlmgrenChrissTrajectory, 
  calculateMarketImpact, 
  calculatePovSlice, 
  calculateTCAMetrics, 
  calculateTwapSchedule, 
  calculateVwapSchedule, 
  evaluateCircuitBreakers, 
  generateLevel2Book 
} from './algo/engine';
import { 
  PaperAccount, 
  createInitialAccount, 
  executePaperSliceFill, 
  loadPaperAccount, 
  savePaperAccount, 
  updatePositionsMarketPrices, 
  calculatePortfolioSummary 
} from './algo/paperAccount';
import { STRATEGY_DETAILS } from './data/mockAssets';
import { DirectorySymbol, SYMBOLS_DIRECTORY } from './data/symbolsDirectory';
import { fetchLiveQuoteFromApi, convertDirectoryToTradableAsset } from './services/marketDataService';
import { Header } from './components/Header';
import { TCAMetricsBar } from './components/TCAMetricsBar';
import { AlgoConfigPanel } from './components/AlgoConfigPanel';
import { Level2OrderBook } from './components/Level2OrderBook';
import { ExecutionTrajectoryChart } from './components/ExecutionTrajectoryChart';
import { LiveTradeBlotter } from './components/LiveTradeBlotter';
import { StrategyLab } from './components/StrategyLab';
import { RiskLimitsPanel } from './components/RiskLimitsPanel';
import { AlgoCodeViewer } from './components/AlgoCodeViewer';
import { PositionPnlView } from './components/PositionPnlView';
import { CustomFormulaStudio } from './components/CustomFormulaStudio';
import { AlertOctagon, CheckCircle2, Play, ShieldAlert } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'terminal' | 'pnl' | 'lab' | 'formula' | 'risk' | 'code'>('terminal');
  const [status, setStatus] = useState<ExecutionStatus>('IDLE');
  const [speed, setSpeed] = useState<number>(1);
  const [haltReason, setHaltReason] = useState<string | null>(null);
  const [isLiveFeed, setIsLiveFeed] = useState<boolean>(true);

  // Persistent Paper Trading Account
  const [paperAccount, setPaperAccount] = useState<PaperAccount>(() => loadPaperAccount());

  // Active Instrument Asset
  const [activeAsset, setActiveAsset] = useState<TradableAsset>(() => {
    const defaultSymbol = SYMBOLS_DIRECTORY[0]; // NVDA
    return convertDirectoryToTradableAsset(defaultSymbol);
  });

  // Active Order & Strategy Configuration
  const [config, setConfig] = useState<AlgoConfig>({
    symbol: activeAsset.symbol,
    side: 'BUY',
    strategy: 'vwap',
    totalQuantity: 10000,
    durationSeconds: 180, // 3 mins default for lively demo
    sliceIntervalSeconds: 5,
    limitPrice: Math.round(activeAsset.currentPrice * 1.05),
    povTargetRate: 0.15,
    jitterPct: 0.10,
    riskAversionLambda: 0.0002,
    icebergDisplayQty: 500,
    venue: 'SMART_SOR',
    maxSlippageBps: 15.0,
    maxSpreadBpsHalt: 10.0,
    urgency: 'NEUTRAL',
    circuitBreakersEnabled: true,
    autoExitEnabled: false
  });

  // Level-2 Order Book
  const [orderBook, setOrderBook] = useState<OrderBook>(() => 
    generateLevel2Book(activeAsset.currentPrice, activeAsset.spreadBps)
  );

  const [slices, setSlices] = useState<OrderSlice[]>([]);
  const [currentSliceIndex, setCurrentSliceIndex] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [lastFill, setLastFill] = useState<{ price: number; side: 'BUY' | 'SELL'; qty: number } | undefined>();

  // Execution Trajectory
  const [trajectory, setTrajectory] = useState<ExecutionTrajectoryPoint[]>([]);

  // TCA Metrics
  const [metrics, setMetrics] = useState<ExecutionMetrics>({
    arrivalPrice: activeAsset.currentPrice,
    currentPrice: activeAsset.currentPrice,
    executedQuantity: 0,
    totalQuantity: config.totalQuantity,
    progressPct: 0,
    executedAvgPrice: activeAsset.currentPrice,
    marketVwap: activeAsset.currentPrice,
    executedVwap: activeAsset.currentPrice,
    vwapAlphaBps: 0,
    implementationShortfallDollars: 0,
    implementationShortfallBps: 0,
    totalSlippageDollars: 0,
    totalSlippageBps: 0,
    effectiveSpreadBps: 0,
    realizedMarketImpactBps: 0,
    fillCount: 0,
    avgFillLatencyMs: 0.8,
    circuitBreakerTriggered: false,
    unrealizedPnlDollars: 0,
    unrealizedPnlPct: 0,
    positionNotionalDollars: 0,
    algoSavingsDollars: 0
  });

  // Fetch live market data when active asset changes
  useEffect(() => {
    let isCancelled = false;

    async function loadQuote() {
      const live = await fetchLiveQuoteFromApi(activeAsset.symbol);
      if (!isCancelled && live && live.price > 0) {
        setIsLiveFeed(true);
        setActiveAsset(prev => ({
          ...prev,
          currentPrice: live.price,
          avgDailyVolume: live.volume || prev.avgDailyVolume
        }));

        setOrderBook(generateLevel2Book(live.price, activeAsset.spreadBps));
        setConfig(c => ({ ...c, limitPrice: Number((live.price * 1.05).toFixed(2)) }));
        setMetrics(m => ({
          ...m,
          arrivalPrice: live.price,
          currentPrice: live.price,
          marketVwap: live.price,
          executedAvgPrice: live.price
        }));
      }
    }

    loadQuote();
    return () => { isCancelled = true; };
  }, [activeAsset.symbol]);

  // Handle asset switch from modal
  const handleSelectNewAsset = async (item: DirectorySymbol) => {
    const live = await fetchLiveQuoteFromApi(item.symbol);
    const livePrice = live && live.price > 0 ? live.price : item.defaultPrice;
    const newAsset = convertDirectoryToTradableAsset(item, livePrice);

    setActiveAsset(newAsset);
    setConfig(prev => ({
      ...prev,
      symbol: item.symbol,
      limitPrice: Number((livePrice * (prev.side === 'BUY' ? 1.05 : 0.95)).toFixed(2))
    }));
    setOrderBook(generateLevel2Book(livePrice, item.spreadBps));
    setMetrics(m => ({
      ...m,
      arrivalPrice: livePrice,
      currentPrice: livePrice,
      marketVwap: livePrice,
      executedAvgPrice: livePrice
    }));
  };

  // State refs for simulation interval
  const stateRef = useRef({
    status,
    speed,
    config,
    slices,
    currentSliceIndex,
    elapsedSeconds,
    orderBook,
    metrics,
    trajectory,
    activeAsset,
    paperAccount
  });

  useEffect(() => {
    stateRef.current = {
      status,
      speed,
      config,
      slices,
      currentSliceIndex,
      elapsedSeconds,
      orderBook,
      metrics,
      trajectory,
      activeAsset,
      paperAccount
    };
  });

  const updateConfig = (newConfig: Partial<AlgoConfig>) => {
    setConfig(prev => ({ ...prev, ...newConfig }));
  };

  // Reset or re-fund paper trading account
  const handleResetAccount = (funding: number) => {
    const fresh = createInitialAccount(funding);
    setPaperAccount(fresh);
    savePaperAccount(fresh);
  };

  // Deploy algorithm order slicing
  const handleDeploy = () => {
    const numSlices = Math.max(2, Math.round(config.durationSeconds / config.sliceIntervalSeconds));
    let sliceQuantities: number[] = [];

    if (config.strategy === 'twap') {
      sliceQuantities = calculateTwapSchedule(config.totalQuantity, numSlices, config.jitterPct);
    } else if (config.strategy === 'vwap') {
      sliceQuantities = calculateVwapSchedule(config.totalQuantity, numSlices, config.jitterPct);
    } else if (config.strategy === 'almgren-chriss') {
      sliceQuantities = calculateAlmgrenChrissTrajectory(
        config.totalQuantity,
        numSlices,
        config.riskAversionLambda,
        activeAsset.intradayVolatility,
        2.5e-6
      );
    } else if (config.strategy === 'pov') {
      const estMarketVolumePerSlice = (activeAsset.avgDailyVolume / (6.5 * 3600)) * config.sliceIntervalSeconds * 4;
      const initialSlice = calculatePovSlice(estMarketVolumePerSlice, config.povTargetRate, config.totalQuantity);
      sliceQuantities = Array.from({ length: numSlices }, () => initialSlice);
    } else if (config.strategy === 'iceberg') {
      sliceQuantities = Array.from({ length: numSlices }, () => config.icebergDisplayQty);
    } else {
      sliceQuantities = calculateTwapSchedule(config.totalQuantity, numSlices, 0.2);
    }

    const newSlices: OrderSlice[] = sliceQuantities.map((qty, idx) => ({
      id: `slice-${idx + 1}-${Date.now()}`,
      sliceIndex: idx + 1,
      totalSlices: numSlices,
      scheduledTime: idx * config.sliceIntervalSeconds,
      quantity: qty,
      filledQuantity: 0,
      targetPrice: activeAsset.currentPrice,
      executedPrice: 0,
      slippageBps: 0,
      marketImpactBps: 0,
      venue: config.venue,
      status: 'PENDING',
      timestamp: new Date().toLocaleTimeString()
    }));

    const initialTraj: ExecutionTrajectoryPoint[] = [
      {
        timePct: 0,
        timeSec: 0,
        benchmarkScheduleQty: 0,
        actualExecutedQty: 0,
        marketCumulativeVolume: 0,
        currentPrice: activeAsset.currentPrice
      }
    ];

    setSlices(newSlices);
    setCurrentSliceIndex(0);
    setElapsedSeconds(0);
    setTrajectory(initialTraj);
    setHaltReason(null);
    setStatus('RUNNING');
    setLastFill(undefined);

    setMetrics({
      arrivalPrice: activeAsset.currentPrice,
      currentPrice: activeAsset.currentPrice,
      executedQuantity: 0,
      totalQuantity: config.totalQuantity,
      progressPct: 0,
      executedAvgPrice: activeAsset.currentPrice,
      marketVwap: activeAsset.currentPrice,
      executedVwap: activeAsset.currentPrice,
      vwapAlphaBps: 0,
      implementationShortfallDollars: 0,
      implementationShortfallBps: 0,
      totalSlippageDollars: 0,
      totalSlippageBps: 0,
      effectiveSpreadBps: 0,
      realizedMarketImpactBps: 0,
      fillCount: 0,
      avgFillLatencyMs: 0.8,
      circuitBreakerTriggered: false,
      unrealizedPnlDollars: 0,
      unrealizedPnlPct: 0,
      positionNotionalDollars: 0,
      algoSavingsDollars: 0
    });
  };

  const handlePauseResume = () => {
    if (status === 'RUNNING') {
      setStatus('PAUSED');
    } else if (status === 'PAUSED') {
      setStatus('RUNNING');
    }
  };

  const handleKillSwitch = () => {
    setStatus('CANCELED');
    setSlices(prev => prev.map(s => s.status === 'PENDING' ? { ...s, status: 'CANCELED' } : s));
  };

  const handleReset = () => {
    setStatus('IDLE');
    setSlices([]);
    setCurrentSliceIndex(0);
    setElapsedSeconds(0);
    setTrajectory([]);
    setHaltReason(null);
    setLastFill(undefined);
    setOrderBook(generateLevel2Book(activeAsset.currentPrice, activeAsset.spreadBps));
  };

  const handleSimulateShock = () => {
    if (status !== 'RUNNING') return;
    const blownOutSpread = 16.5;
    const newBook = generateLevel2Book(orderBook.midPrice, blownOutSpread);
    setOrderBook(newBook);

    const check = evaluateCircuitBreakers(
      config,
      blownOutSpread,
      orderBook.midPrice,
      metrics.arrivalPrice,
      metrics.totalSlippageBps
    );

    if (check.triggered) {
      setStatus('HALTED_CIRCUIT_BREAKER');
      setHaltReason(check.reason || 'Spread blown out above risk tolerance.');
    }
  };

  // Main simulation heartbeat loop
  useEffect(() => {
    if (status !== 'RUNNING') return;

    const intervalTime = 1000 / speed;
    const timer = setInterval(() => {
      const {
        config: currConfig,
        slices: currSlices,
        currentSliceIndex: currIdx,
        elapsedSeconds: currElapsed,
        orderBook: currBook,
        metrics: currMetrics,
        trajectory: currTraj,
        activeAsset: currAsset,
        paperAccount: currAccount
      } = stateRef.current;

      const nextElapsed = currElapsed + 1;
      setElapsedSeconds(nextElapsed);

      // Simulated continuous micro-tick price motion around live market quotes
      const dt = 1 / 3600;
      const drift = 0.00004;
      const randomNormal = (Math.random() + Math.random() + Math.random() - 1.5) * 1.2;
      const dPrice = currBook.midPrice * (drift * dt + currAsset.intradayVolatility * Math.sqrt(dt) * randomNormal);
      const newMidPrice = Number(Math.max(0.01, currBook.midPrice + dPrice).toFixed(2));

      // Fluctuate spread slightly around baseline
      const spreadBps = Number(Math.max(0.6, currAsset.spreadBps + (Math.random() * 0.8 - 0.4)).toFixed(1));
      const updatedBook = generateLevel2Book(newMidPrice, spreadBps);
      setOrderBook(updatedBook);

      // Simulated background tape volume
      const marketTickVolume = Math.round(1500 + Math.random() * 4500);
      const rollingMarketVwap = Number(
        ((currMetrics.marketVwap * nextElapsed + newMidPrice) / (nextElapsed + 1)).toFixed(3)
      );

      // Check if it's time to execute a slice
      const isSliceTime = nextElapsed % currConfig.sliceIntervalSeconds === 0;

      if (isSliceTime && currIdx < currSlices.length) {
        const targetSlice = currSlices[currIdx];
        const topBookDepth = currConfig.side === 'BUY' ? updatedBook.asks[0].size : updatedBook.bids[0].size;
        
        // Calculate market impact and realized fill price
        const impact = calculateMarketImpact(
          targetSlice.quantity,
          topBookDepth,
          spreadBps,
          currConfig.urgency
        );

        const bestOppositePrice = currConfig.side === 'BUY' ? updatedBook.asks[0].price : updatedBook.bids[0].price;
        const slippageDollars = bestOppositePrice * (impact.totalSlippageBps / 10000);
        const fillPrice = currConfig.side === 'BUY' 
          ? Number((bestOppositePrice + slippageDollars).toFixed(2))
          : Number((bestOppositePrice - slippageDollars).toFixed(2));

        // Evaluate Circuit Breakers
        const cbCheck = evaluateCircuitBreakers(
          currConfig,
          spreadBps,
          fillPrice,
          currMetrics.arrivalPrice,
          impact.totalSlippageBps
        );

        if (cbCheck.triggered) {
          setStatus('HALTED_CIRCUIT_BREAKER');
          setHaltReason(cbCheck.reason || 'Circuit breaker triggered by risk controller.');
          return;
        }

        // Fill the slice
        const updatedSlices = [...currSlices];
        updatedSlices[currIdx] = {
          ...targetSlice,
          filledQuantity: targetSlice.quantity,
          executedPrice: fillPrice,
          slippageBps: impact.totalSlippageBps,
          marketImpactBps: impact.permanentImpactBps,
          status: 'FILLED',
          timestamp: new Date().toLocaleTimeString()
        };

        setSlices(updatedSlices);
        setCurrentSliceIndex(currIdx + 1);
        setLastFill({ price: fillPrice, side: currConfig.side, qty: targetSlice.quantity });

        // Update Persistent Paper Trading Account!
        const paperResult = executePaperSliceFill(currAccount, {
          symbol: currConfig.symbol,
          name: currAsset.name,
          side: currConfig.side,
          quantity: targetSlice.quantity,
          fillPrice,
          timestamp: new Date().toLocaleTimeString()
        });
        setPaperAccount(paperResult.updatedAccount);

        // Update TCA metrics
        const tca = calculateTCAMetrics(
          currMetrics.arrivalPrice,
          fillPrice,
          currConfig.side,
          updatedSlices,
          rollingMarketVwap,
          currConfig.totalQuantity
        );

        setMetrics({
          ...currMetrics,
          ...tca,
          currentPrice: fillPrice,
          fillCount: currIdx + 1,
          avgFillLatencyMs: Number((0.6 + Math.random() * 0.4).toFixed(2))
        });

        // Add to execution trajectory
        const timePct = Math.min(100, (nextElapsed / currConfig.durationSeconds) * 100);
        const benchmarkCumulative = ((currIdx + 1) / currSlices.length) * currConfig.totalQuantity;
        const actualCumulative = tca.executedQuantity;

        setTrajectory(prev => [
          ...prev,
          {
            timePct,
            timeSec: nextElapsed,
            benchmarkScheduleQty: benchmarkCumulative,
            actualExecutedQty: actualCumulative,
            marketCumulativeVolume: (prev[prev.length - 1]?.marketCumulativeVolume || 0) + marketTickVolume,
            currentPrice: fillPrice
          }
        ]);

        if (currIdx + 1 >= currSlices.length) {
          setStatus('COMPLETED');
        }
      } else {
        // Continuous market price updates between slices (updates MTM P&L & Paper Account in real-time)
        let livePnlDollars = currMetrics.unrealizedPnlDollars;
        let livePnlPct = currMetrics.unrealizedPnlPct;
        let livePosNotional = currMetrics.positionNotionalDollars;

        if (currMetrics.executedQuantity > 0) {
          const pnlDiff = currConfig.side === 'BUY' 
            ? newMidPrice - currMetrics.executedAvgPrice 
            : currMetrics.executedAvgPrice - newMidPrice;
          livePnlDollars = Number((pnlDiff * currMetrics.executedQuantity).toFixed(2));
          livePnlPct = Number(((pnlDiff / currMetrics.executedAvgPrice) * 100).toFixed(2));
          livePosNotional = Number((currMetrics.executedQuantity * newMidPrice).toFixed(2));
        }

        // Update paper account position mark-to-market prices
        const updatedAccountWithPrices = updatePositionsMarketPrices(currAccount, {
          [currConfig.symbol]: newMidPrice
        });
        setPaperAccount(updatedAccountWithPrices);

        setMetrics(m => ({
          ...m,
          currentPrice: newMidPrice,
          marketVwap: rollingMarketVwap,
          unrealizedPnlDollars: livePnlDollars,
          unrealizedPnlPct: livePnlPct,
          positionNotionalDollars: livePosNotional
        }));
      }

    }, intervalTime);

    return () => clearInterval(timer);
  }, [status, speed]);

  const portfolioSummary = calculatePortfolioSummary(paperAccount);

  return (
    <div className="min-h-screen bg-[#080a0f] text-slate-100 flex flex-col font-sans select-none">
      {/* Top Institutional Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        status={status}
        speed={speed}
        setSpeed={setSpeed}
        onPauseResume={handlePauseResume}
        onKillSwitch={handleKillSwitch}
        onReset={handleReset}
        symbol={config.symbol}
        unrealizedPnl={metrics.unrealizedPnlDollars}
        unrealizedPnlPct={metrics.unrealizedPnlPct}
        hasFills={metrics.executedQuantity > 0}
        totalEquity={portfolioSummary.totalEquity}
        cashBalance={portfolioSummary.cashBalance}
        isLiveFeed={isLiveFeed}
      />

      {/* Circuit Breaker Alert Banner */}
      {status === 'HALTED_CIRCUIT_BREAKER' && (
        <div className="bg-rose-950/90 border-b border-rose-800 text-rose-200 px-4 py-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs animate-in slide-in-from-top-2 gap-2">
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="font-bold">CIRCUIT BREAKER ENGAGED:</span>
            <span>{haltReason}</span>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              onClick={() => {
                updateConfig({ circuitBreakersEnabled: false });
                setStatus('RUNNING');
                setHaltReason(null);
              }}
              className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] rounded cursor-pointer transition-colors shadow-sm"
              title="Turn off all circuit breakers completely and resume execution immediately"
            >
              Turn Off Circuit Breakers & Resume
            </button>
            <button
              onClick={() => setStatus('PAUSED')}
              className="px-2.5 py-1 bg-rose-800 hover:bg-rose-700 text-white rounded font-bold text-[11px] cursor-pointer"
            >
              Acknowledge & Pause
            </button>
          </div>
        </div>
      )}

      {/* Completion Notification Banner */}
      {status === 'COMPLETED' && (
        <div className="bg-emerald-950/90 border-b border-emerald-800 text-emerald-200 px-4 py-2 flex items-center justify-between text-xs animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span className="font-bold">ALGORITHM EXECUTION COMPLETE:</span>
            <span>
              All {metrics.executedQuantity.toLocaleString()} shares filled at ${metrics.executedAvgPrice.toFixed(2)} average · Account Cash & Position updated.
            </span>
          </div>
          <button
            onClick={handleReset}
            className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-700 text-white rounded font-bold text-[11px] cursor-pointer"
          >
            New Order
          </button>
        </div>
      )}

      {/* Real-Time Transaction Cost Analysis & P&L Bar */}
      <TCAMetricsBar
        metrics={metrics}
        side={config.side}
        strategyName={STRATEGY_DETAILS[config.strategy].name}
      />

      {/* Main Tab Router */}
      <main className="flex-1 p-3">
        {activeTab === 'terminal' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 max-w-[1700px] mx-auto">
            {/* Left Column: Order Configuration (4 cols) */}
            <div className="lg:col-span-4 xl:col-span-4 flex flex-col gap-3">
              <AlgoConfigPanel
                config={config}
                onChangeConfig={updateConfig}
                onDeploy={handleDeploy}
                isExecuting={status === 'RUNNING'}
                activeAsset={activeAsset}
                onSelectNewAsset={handleSelectNewAsset}
                availableCash={portfolioSummary.cashBalance}
              />
            </div>

            {/* Middle Column: Execution Trajectory & Blotter (5 cols) */}
            <div className="lg:col-span-5 xl:col-span-5 flex flex-col gap-3">
              <ExecutionTrajectoryChart
                trajectory={trajectory}
                slices={slices}
                totalQty={config.totalQuantity}
                strategyName={config.strategy}
              />

              <div className="flex-1 min-h-[300px]">
                <LiveTradeBlotter
                  slices={slices}
                  side={config.side}
                  symbol={config.symbol}
                  strategy={config.strategy}
                  currentPrice={orderBook.midPrice}
                />
              </div>
            </div>

            {/* Right Column: Level-2 Market Depth Ladder (3 cols) */}
            <div className="lg:col-span-3 xl:col-span-3">
              <Level2OrderBook
                orderBook={orderBook}
                lastFillPrice={lastFill?.price}
                lastFillSide={lastFill?.side}
                lastFillQty={lastFill?.qty}
              />
            </div>
          </div>
        )}

        {activeTab === 'pnl' && (
          <PositionPnlView
            metrics={metrics}
            slices={slices}
            side={config.side}
            symbol={config.symbol}
            strategy={config.strategy}
            paperAccount={paperAccount}
            onResetAccount={handleResetAccount}
            onSelectPositionSymbol={(sym) => {
              const matched = SYMBOLS_DIRECTORY.find(s => s.symbol === sym);
              if (matched) {
                handleSelectNewAsset(matched);
                setActiveTab('terminal');
              }
            }}
          />
        )}

        {activeTab === 'lab' && <StrategyLab />}

        {activeTab === 'risk' && (
          <RiskLimitsPanel
            config={config}
            onChangeConfig={updateConfig}
            onSimulateShock={handleSimulateShock}
            isExecuting={status === 'RUNNING'}
          />
        )}

        {activeTab === 'formula' && (
          <CustomFormulaStudio
            orderBook={orderBook}
            activeAsset={activeAsset}
            config={config}
          />
        )}

        {activeTab === 'code' && (
          <AlgoCodeViewer
            config={config}
            activeAsset={activeAsset}
            onPaperAccountUpdated={() => {
              setPaperAccount(loadPaperAccount());
            }}
          />
        )}
      </main>

      {/* Footer Status Bar */}
      <footer className="border-t border-slate-900 bg-[#07090e] px-4 py-1.5 text-[10px] text-slate-400 flex flex-col sm:flex-row items-center justify-between font-mono gap-1">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            FIX 5.0 SP2 PROTOCOL
          </span>
          <span aria-hidden="true">·</span>
          <span>ROUTING: SMART ORDER ROUTER (SOR)</span>
          <span aria-hidden="true">·</span>
          <span>MARKET DATA: NYSE / NASDAQ / S&P 500 / CRYPTO LIVE TAPE</span>
        </div>
        <div className="flex items-center gap-3 text-slate-400">
          <span>PORTFOLIO EQUITY: ${portfolioSummary.totalEquity.toLocaleString()}</span>
          <span aria-hidden="true">·</span>
          <span>EXECLAB TERMINAL</span>
        </div>
      </footer>
    </div>
  );
}
