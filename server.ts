/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json());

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

async function fetchLiveQuote(symbol: string): Promise<CachedQuote | null> {
  const cleanSymbol = symbol.trim().toUpperCase();
  const cached = quoteCache.get(cleanSymbol);
  if (cached && Date.now() < cached.expires) {
    return cached.data;
  }

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cleanSymbol)}?interval=1d&range=1d`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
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
  const symbol = (req.query.symbol as string) || 'NVDA';
  const quote = await fetchLiveQuote(symbol);
  if (!quote) {
    return res.status(502).json({ error: 'Failed to retrieve real-time quote', symbol });
  }
  return res.json({ symbol, ...quote });
});

// GET /api/quotes?symbols=AAPL,MSFT,NVDA,BTC-USD
app.get('/api/quotes', async (req: Request, res: Response) => {
  const symbolsParam = (req.query.symbols as string) || 'NVDA,AAPL,SPY';
  const symbols = symbolsParam.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);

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
  const query = (req.query.q as string || '').trim();
  if (!query) {
    return res.json({ results: [] });
  }

  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=8&newsCount=0`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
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

import { execFile } from 'child_process';
import fs from 'fs';

// POST /api/python/execute - Runs Python algo engine with real Python 3 process
app.post('/api/python/execute', async (req: Request, res: Response) => {
  try {
    const payload = JSON.stringify(req.body);
    const scriptPath = path.resolve(__dirname, 'python_trading_engine', 'main.py');

    execFile('python3', [scriptPath, '--json-input', payload, '--json'], { timeout: 15000 }, (error, stdout, stderr) => {
      if (error) {
        console.error('[PythonEngine] Error executing Python engine:', error, stderr);
        return res.status(500).json({
          error: error.message,
          stderr,
          stdout
        });
      }

      try {
        const parsed = JSON.parse(stdout);
        return res.json({
          success: true,
          engine: 'Python 3.10 Execution Engine',
          result: parsed,
          rawOutput: stdout
        });
      } catch (e: any) {
        return res.json({
          success: true,
          engine: 'Python 3.10 Execution Engine',
          rawOutput: stdout
        });
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/python/test - Runs Python unit tests
app.post('/api/python/test', async (_req: Request, res: Response) => {
  const testPath = path.resolve(__dirname, 'python_trading_engine', 'test_algo.py');
  execFile('python3', [testPath], { timeout: 10000 }, (error, stdout, stderr) => {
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
    return res.status(500).json({ error: err.message });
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ExecLab Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
