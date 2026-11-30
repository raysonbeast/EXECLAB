/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import 'dotenv/config';
import express, { Request, Response } from 'express';
import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const isProduction = process.env.NODE_ENV === 'production';

const SYMBOL_REGEX = /^[A-Z0-9.\-=^]{1,20}$/;
const ALLOWED_STRATEGIES = new Set(['twap', 'vwap', 'pov', 'almgren-chriss', 'iceberg', 'sniper']);

const DEFAULT_MARKET_DATA_BASE_URL = 'https://query1.finance.yahoo.com';
const ALLOWED_MARKET_DATA_HOSTS = new Set(
  (process.env.MARKET_DATA_ALLOWED_HOSTS || 'query1.finance.yahoo.com,query2.finance.yahoo.com')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
);

function resolveMarketDataBaseUrl(): string {
  const configured = (process.env.MARKET_DATA_API_BASE_URL || DEFAULT_MARKET_DATA_BASE_URL).trim();
  try {
    const parsed = new URL(configured);
    if (parsed.protocol !== 'https:') {
      throw new Error('Market data base URL must use HTTPS');
    }
    if (!ALLOWED_MARKET_DATA_HOSTS.has(parsed.hostname.toLowerCase())) {
      throw new Error('Market data host is not in MARKET_DATA_ALLOWED_HOSTS');
    }
    return parsed.origin;
  } catch (err) {
    console.warn('[Config] Invalid MARKET_DATA_API_BASE_URL, falling back to default:', (err as Error).message);
    return DEFAULT_MARKET_DATA_BASE_URL;
  }
}

function resolvePythonBinary(): string {
  const configured = (process.env.PYTHON_BIN || 'python3').trim();
  return /^[a-zA-Z0-9._/-]+$/.test(configured) ? configured : 'python3';
}

const MARKET_DATA_BASE_URL = resolveMarketDataBaseUrl();
const PYTHON_BIN = resolvePythonBinary();

app.use(express.json({ limit: '32kb' }));

// In-memory quote cache (5-second TTL to avoid external rate limits)
interface CachedQuote {
  price: number;
  prevClose: number;
  dayHigh: number;
  dayLow: number;
  volume: number;
  timestamp: number;
  name?: string;
  source: string;
}

const quoteCache = new Map<string, { data: CachedQuote; expires: number }>();

function sanitizeSymbol(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  return SYMBOL_REGEX.test(cleaned) ? cleaned : null;
}

async function fetchLiveQuote(symbol: string): Promise<CachedQuote | null> {
  const cleanSymbol = sanitizeSymbol(symbol);
  if (!cleanSymbol) return null;

  const cached = quoteCache.get(cleanSymbol);
  if (cached && Date.now() < cached.expires) {
    return cached.data;
  }

  try {
    const url = `${MARKET_DATA_BASE_URL}/v8/finance/chart/${encodeURIComponent(cleanSymbol)}?interval=1d&range=1d`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'ExecLab-MarketData/1.0'
      },
      signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) {
      throw new Error(`Upstream returned status ${response.status}`);
    }

    const json = await response.json() as any;
    const result = json?.chart?.result?.[0];
    if (!result || !result.meta) {
      throw new Error('Invalid quote structure');
    }

    const meta = result.meta;
    const price = Number(meta.regularMarketPrice || meta.chartPreviousClose || 0);
    const prevClose = Number(meta.previousClose || meta.chartPreviousClose || price);
    const dayHigh = Number(meta.regularMarketDayHigh || price);
    const dayLow = Number(meta.regularMarketDayLow || price);
    const volume = Number(meta.regularMarketVolume || 10000000);

    const data: CachedQuote = {
      price,
      prevClose,
      dayHigh,
      dayLow,
      volume,
      timestamp: Date.now(),
      name: meta.shortName || meta.longName || cleanSymbol,
      source: 'Yahoo Finance Live Tape'
    };

    quoteCache.set(cleanSymbol, { data, expires: Date.now() + 5000 });
    return data;
  } catch (err: any) {
    console.warn(`[MarketData] Failed to fetch live quote for ${cleanSymbol}:`, err.message);
    return null;
  }
}

// GET /api/quote?symbol=NVDA
app.get('/api/quote', async (req: Request, res: Response) => {
  const symbol = sanitizeSymbol(req.query.symbol ?? 'NVDA');
  if (!symbol) {
    return res.status(400).json({ error: 'Invalid ticker symbol format' });
  }

  const quote = await fetchLiveQuote(symbol);
  if (!quote) {
    return res.status(502).json({ error: 'Failed to retrieve real-time quote', symbol });
  }
  return res.json({ symbol, ...quote });
});

// GET /api/quotes?symbols=AAPL,MSFT,NVDA,BTC-USD
app.get('/api/quotes', async (req: Request, res: Response) => {
  const symbolsParam = typeof req.query.symbols === 'string' ? req.query.symbols : 'NVDA,AAPL,SPY';
  const rawSymbols = symbolsParam.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);

  if (rawSymbols.length > 25) {
    return res.status(400).json({ error: 'Too many symbols requested (max 25)' });
  }

  const symbols = rawSymbols.filter((s) => SYMBOL_REGEX.test(s));
  if (symbols.length === 0) {
    return res.status(400).json({ error: 'No valid ticker symbols provided' });
  }

  const results = await Promise.all(
    symbols.map(async (s) => {
      const q = await fetchLiveQuote(s);
      return { symbol: s, quote: q };
    })
  );

  return res.json({ quotes: results });
});

// GET /api/search?q=apple
app.get('/api/search', async (req: Request, res: Response) => {
  const rawQuery = typeof req.query.q === 'string' ? req.query.q : '';
  const query = rawQuery.replace(/[\r\n\t]/g, ' ').trim().slice(0, 50);
  if (!query) {
    return res.json({ results: [] });
  }

  try {
    const url = `${MARKET_DATA_BASE_URL}/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=8&newsCount=0`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'ExecLab-MarketData/1.0'
      },
      signal: AbortSignal.timeout(5000)
    });

    if (response.ok) {
      const data = await response.json() as any;
      const quotes = data.quotes || [];
      const cleanResults = quotes.map((q: any) => ({
        symbol: q.symbol,
        name: q.shortname || q.longname || q.symbol,
        exchange: q.exchange,
        quoteType: q.quoteType
      }));
      return res.json({ results: cleanResults });
    }
  } catch (err: any) {
    console.warn('[MarketData] Search query failed:', err.message);
  }

  return res.json({ results: [] });
});

// ==========================================
// Python Trading Engine Integration Endpoints
// ==========================================

function sanitizeExecutionPayload(body: any) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid execution request body' };
  }

  const symbol = sanitizeSymbol(body.symbol ?? 'NVDA');
  if (!symbol) {
    return { error: 'Invalid symbol in execution request' };
  }

  const side = body.side === 'SELL' ? 'SELL' : 'BUY';
  const strategy = typeof body.strategy === 'string' && ALLOWED_STRATEGIES.has(body.strategy)
    ? body.strategy
    : 'vwap';

  const totalQuantity = Math.min(10_000_000, Math.max(1, Math.round(Number(body.totalQuantity) || 10000)));
  const durationSeconds = Math.min(86400, Math.max(1, Math.round(Number(body.durationSeconds) || 60)));
  const sliceIntervalSeconds = Math.min(3600, Math.max(1, Math.round(Number(body.sliceIntervalSeconds) || 5)));

  let limitPrice: number | null = null;
  if (body.limitPrice !== undefined && body.limitPrice !== null && body.limitPrice !== '') {
    const parsedLimit = Number(body.limitPrice);
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      return { error: 'limitPrice must be a positive finite number' };
    }
    limitPrice = parsedLimit;
  }

  const circuitBreakersEnabled = body.circuitBreakersEnabled !== false;

  return {
    data: {
      symbol,
      side,
      strategy,
      totalQuantity,
      durationSeconds,
      sliceIntervalSeconds,
      limitPrice,
      circuitBreakersEnabled
    }
  };
}

// POST /api/python/execute - Runs Python algo engine with real Python 3 process
app.post('/api/python/execute', async (req: Request, res: Response) => {
  const validated = sanitizeExecutionPayload(req.body);
  if ('error' in validated) {
    return res.status(400).json({ error: validated.error });
  }

  try {
    const payload = JSON.stringify(validated.data);
    const scriptPath = path.resolve(__dirname, 'python_trading_engine', 'main.py');

    execFile(PYTHON_BIN, [scriptPath, '--json-input', payload, '--json'], { timeout: 15000 }, (error, stdout, stderr) => {
      if (error) {
        console.error('[PythonEngine] Error executing Python engine:', error.message, stderr);
        return res.status(500).json({
          error: 'Python execution engine failed to process the order'
        });
      }

      try {
        const parsed = JSON.parse(stdout);
        return res.json({
          success: true,
          engine: 'Python 3 Execution Engine',
          result: parsed,
          rawOutput: stdout
        });
      } catch {
        return res.json({
          success: true,
          engine: 'Python 3 Execution Engine',
          rawOutput: stdout
        });
      }
    });
  } catch (err: any) {
    console.error('[PythonEngine] Unexpected error:', err?.message || err);
    return res.status(500).json({ error: 'Internal server error invoking Python engine' });
  }
});

// POST /api/python/test - Runs Python unit tests
app.post('/api/python/test', async (_req: Request, res: Response) => {
  const testPath = path.resolve(__dirname, 'python_trading_engine', 'test_algo.py');
  execFile(PYTHON_BIN, [testPath], { timeout: 10000 }, (error, stdout, stderr) => {
    return res.json({
      success: !error,
      output: (stdout + '\n' + stderr).trim()
    });
  });
});

// GET /api/python/code - Returns source files for Python & C++ engines
app.get('/api/python/code', async (_req: Request, res: Response) => {
  try {
    const files = {
      'python/algo_engine.py': fs.readFileSync(path.resolve(__dirname, 'python_trading_engine', 'algo_engine.py'), 'utf-8'),
      'python/paper_account.py': fs.readFileSync(path.resolve(__dirname, 'python_trading_engine', 'paper_account.py'), 'utf-8'),
      'python/market_data.py': fs.readFileSync(path.resolve(__dirname, 'python_trading_engine', 'market_data.py'), 'utf-8'),
      'python/main.py': fs.readFileSync(path.resolve(__dirname, 'python_trading_engine', 'main.py'), 'utf-8'),
      'python/types_def.py': fs.readFileSync(path.resolve(__dirname, 'python_trading_engine', 'types_def.py'), 'utf-8'),
      'cpp/algo_engine.hpp': fs.readFileSync(path.resolve(__dirname, 'cpp_trading_engine', 'algo_engine.hpp'), 'utf-8'),
      'cpp/main.cpp': fs.readFileSync(path.resolve(__dirname, 'cpp_trading_engine', 'main.cpp'), 'utf-8'),
    };
    return res.json({ files });
  } catch (err: any) {
    console.error('[PythonEngine] Failed to read engine source files:', err?.message || err);
    return res.status(500).json({ error: 'Failed to load engine source files' });
  }
});

async function startServer() {
  if (isProduction) {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`ExecLab Server listening on port ${PORT}`);
  });
}

startServer();
