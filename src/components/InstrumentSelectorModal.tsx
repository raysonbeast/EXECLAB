/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Check, 
  Coins, 
  Globe, 
  Layers, 
  LineChart, 
  Plus, 
  Search, 
  Sparkles, 
  TrendingUp, 
  X 
} from 'lucide-react';
import { DirectorySymbol, SYMBOLS_DIRECTORY } from '../data/symbolsDirectory';

interface InstrumentSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSymbol: (symbol: DirectorySymbol) => void;
  selectedSymbol: string;
}

export const InstrumentSelectorModal: React.FC<InstrumentSelectorModalProps> = ({
  isOpen,
  onClose,
  onSelectSymbol,
  selectedSymbol
}) => {
  const [query, setQuery] = useState<string>('');
  const [filterCategory, setFilterCategory] = useState<'ALL' | 'EQUITY' | 'ETF' | 'CRYPTO'>('ALL');

  if (!isOpen) return null;

  const q = query.trim().toUpperCase();

  const filtered = SYMBOLS_DIRECTORY.filter((item) => {
    if (filterCategory !== 'ALL' && item.assetClass !== filterCategory) {
      return false;
    }
    if (!q) return true;
    return (
      item.symbol.toUpperCase().includes(q) ||
      item.name.toUpperCase().includes(q) ||
      item.sector.toUpperCase().includes(q)
    );
  });

  const isCustomTicker = q.length >= 1 && !SYMBOLS_DIRECTORY.some(s => s.symbol.toUpperCase() === q);

  const handleCustomAdd = () => {
    const isCrypto = q.includes('USD') || q.includes('BTC') || q.includes('ETH');
    const customItem: DirectorySymbol = {
      symbol: q,
      name: `${q} Corporation / Asset`,
      sector: isCrypto ? 'Digital Asset' : 'Equities',
      assetClass: isCrypto ? 'CRYPTO' : 'EQUITY',
      exchange: isCrypto ? 'CRYPTO' : 'NYSE',
      defaultPrice: 100.00,
      avgDailyVolume: 10000000,
      intradayVolatility: 0.30,
      spreadBps: 2.0
    };
    onSelectSymbol(customItem);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div 
        className="bg-[#0b0e17] border border-slate-800 rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="instrument-modal-title"
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 id="instrument-modal-title" className="font-bold text-white text-sm">
                SELECT TARGET INSTRUMENT (NYSE · S&P 500 · NASDAQ · CRYPTO)
              </h3>
              <p className="text-[11px] text-slate-400">
                Search over all major S&P 500 sectors, NASDAQ-100 giants, NYSE blue chips, ETFs, or Cryptocurrencies.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="p-3 border-b border-slate-800 bg-slate-900/50 flex flex-col gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by symbol, company name, or sector (e.g. NVDA, Apple, S&P 500, BTC-USD)..."
              className="w-full bg-slate-950 border border-slate-700/80 rounded-lg pl-9 pr-4 py-2 text-white font-mono text-xs focus:outline-none focus:border-cyan-500 placeholder:text-slate-500"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono">
            <span className="text-slate-400 text-[10px] uppercase font-bold mr-1">MARKET:</span>
            {(['ALL', 'EQUITY', 'ETF', 'CRYPTO'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCategory(cat)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                  filterCategory === cat
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                {cat === 'ALL' ? 'All Instruments' : cat === 'EQUITY' ? 'Stocks (NYSE/NASDAQ)' : cat === 'ETF' ? 'ETFs / Index' : 'Crypto'}
              </button>
            ))}
          </div>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 divide-y divide-slate-800/60 max-h-[55vh]">
          {isCustomTicker && (
            <div 
              onClick={handleCustomAdd}
              className="p-3 bg-cyan-950/40 border border-cyan-800/80 rounded-lg mb-2 flex items-center justify-between hover:bg-cyan-900/40 cursor-pointer transition-all"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded bg-cyan-900/80 border border-cyan-700 flex items-center justify-center text-cyan-300">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-white font-mono flex items-center gap-2">
                    <span>EXECUTE CUSTOM TICKER: {q}</span>
                    <span className="text-[10px] bg-cyan-900 text-cyan-200 px-1.5 py-0.2 rounded">LIVE FEED</span>
                  </div>
                  <div className="text-[11px] text-cyan-300/80">
                    Fetch real-time order book quotes from live market tape
                  </div>
                </div>
              </div>
              <button className="px-3 py-1 bg-cyan-500 text-slate-950 font-bold rounded text-xs">
                Select {q}
              </button>
            </div>
          )}

          {filtered.length === 0 && !isCustomTicker ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No matching instruments found. Enter any ticker symbol to load custom live quotes.
            </div>
          ) : (
            filtered.map((item) => {
              const isSelected = item.symbol === selectedSymbol;

              return (
                <div
                  key={item.symbol}
                  onClick={() => {
                    onSelectSymbol(item);
                    onClose();
                  }}
                  className={`p-2.5 rounded-lg flex items-center justify-between hover:bg-slate-900/80 cursor-pointer transition-all ${
                    isSelected ? 'bg-cyan-950/30 border border-cyan-800/60' : ''
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded bg-slate-900 border border-slate-800 flex items-center justify-center font-mono font-bold text-xs text-white">
                      {item.symbol.slice(0, 3)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white font-mono text-sm tracking-wide">{item.symbol}</span>
                        <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-1.5 py-0.2 rounded border border-slate-800">
                          {item.exchange}
                        </span>
                        <span className="text-[10px] text-slate-400">· {item.sector}</span>
                      </div>
                      <div className="text-slate-400 text-xs truncate max-w-sm">
                        {item.name}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-right font-mono">
                    <div>
                      <div className="text-sm font-bold text-white font-mono-numbers">
                        ${item.defaultPrice.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        ADV: {(item.avgDailyVolume / 1000000).toFixed(1)}M
                      </div>
                    </div>
                    {isSelected && (
                      <div className="w-6 h-6 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-900/90 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between font-mono">
          <span>{filtered.length} instruments available</span>
          <span className="text-cyan-400">REAL-TIME EQUINIX DIRECT FEED</span>
        </div>
      </div>
    </div>
  );
};
