/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DirectorySymbol {
  symbol: string;
  name: string;
  sector: string;
  assetClass: 'EQUITY' | 'CRYPTO' | 'ETF';
  exchange: 'NYSE' | 'NASDAQ' | 'CRYPTO';
  defaultPrice: number;
  avgDailyVolume: number;
  intradayVolatility: number;
  spreadBps: number;
}

export const SYMBOLS_DIRECTORY: DirectorySymbol[] = [
  // --- TECH GIANTS & NASDAQ 100 ---
  { symbol: 'NVDA', name: 'NVIDIA Corporation', sector: 'Semiconductors', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 138.45, avgDailyVolume: 48500000, intradayVolatility: 0.38, spreadBps: 1.8 },
  { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Consumer Electronics', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 232.80, avgDailyVolume: 52000000, intradayVolatility: 0.22, spreadBps: 1.2 },
  { symbol: 'MSFT', name: 'Microsoft Corporation', sector: 'Software - Infrastructure', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 428.50, avgDailyVolume: 24000000, intradayVolatility: 0.24, spreadBps: 1.3 },
  { symbol: 'GOOGL', name: 'Alphabet Inc. (Class A)', sector: 'Internet Content & Information', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 168.20, avgDailyVolume: 22000000, intradayVolatility: 0.26, spreadBps: 1.5 },
  { symbol: 'AMZN', name: 'Amazon.com, Inc.', sector: 'Internet Retail', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 188.60, avgDailyVolume: 35000000, intradayVolatility: 0.28, spreadBps: 1.4 },
  { symbol: 'META', name: 'Meta Platforms, Inc.', sector: 'Internet Content & Information', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 585.40, avgDailyVolume: 16000000, intradayVolatility: 0.32, spreadBps: 1.6 },
  { symbol: 'TSLA', name: 'Tesla, Inc.', sector: 'Auto Manufacturers', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 218.60, avgDailyVolume: 65000000, intradayVolatility: 0.46, spreadBps: 2.4 },
  { symbol: 'AVGO', name: 'Broadcom Inc.', sector: 'Semiconductors', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 178.50, avgDailyVolume: 14000000, intradayVolatility: 0.34, spreadBps: 1.7 },
  { symbol: 'AMD', name: 'Advanced Micro Devices, Inc.', sector: 'Semiconductors', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 156.30, avgDailyVolume: 42000000, intradayVolatility: 0.42, spreadBps: 2.0 },
  { symbol: 'PLTR', name: 'Palantir Technologies Inc.', sector: 'Software - Infrastructure', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 43.80, avgDailyVolume: 68000000, intradayVolatility: 0.48, spreadBps: 2.2 },
  { symbol: 'ORCL', name: 'Oracle Corporation', sector: 'Software - Infrastructure', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 174.90, avgDailyVolume: 12000000, intradayVolatility: 0.25, spreadBps: 1.6 },
  { symbol: 'CRM', name: 'Salesforce, Inc.', sector: 'Software - Application', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 288.40, avgDailyVolume: 8500000, intradayVolatility: 0.29, spreadBps: 1.8 },
  { symbol: 'ADBE', name: 'Adobe Inc.', sector: 'Software - Infrastructure', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 504.20, avgDailyVolume: 4200000, intradayVolatility: 0.30, spreadBps: 2.1 },
  { symbol: 'NFLX', name: 'Netflix, Inc.', sector: 'Entertainment', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 712.50, avgDailyVolume: 5100000, intradayVolatility: 0.31, spreadBps: 2.2 },
  { symbol: 'INTC', name: 'Intel Corporation', sector: 'Semiconductors', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 22.40, avgDailyVolume: 58000000, intradayVolatility: 0.44, spreadBps: 2.5 },
  { symbol: 'QCOM', name: 'QUALCOMM Incorporated', sector: 'Semiconductors', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 169.80, avgDailyVolume: 11000000, intradayVolatility: 0.33, spreadBps: 1.9 },
  { symbol: 'CSCO', name: 'Cisco Systems, Inc.', sector: 'Communication Equipment', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 56.20, avgDailyVolume: 18000000, intradayVolatility: 0.20, spreadBps: 1.4 },
  { symbol: 'TXN', name: 'Texas Instruments Incorporated', sector: 'Semiconductors', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 202.10, avgDailyVolume: 6500000, intradayVolatility: 0.23, spreadBps: 1.7 },
  { symbol: 'IBM', name: 'International Business Machines', sector: 'Information Technology Services', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 231.40, avgDailyVolume: 5200000, intradayVolatility: 0.21, spreadBps: 1.8 },
  { symbol: 'MU', name: 'Micron Technology, Inc.', sector: 'Semiconductors', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 112.50, avgDailyVolume: 26000000, intradayVolatility: 0.45, spreadBps: 2.3 },

  // --- S&P 500 FINANCIALS & NYSE TITANS ---
  { symbol: 'BRK-B', name: 'Berkshire Hathaway Inc.', sector: 'Financial Conglomerate', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 458.20, avgDailyVolume: 3500000, intradayVolatility: 0.16, spreadBps: 1.1 },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', sector: 'Diversified Banking', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 224.50, avgDailyVolume: 10500000, intradayVolatility: 0.20, spreadBps: 1.2 },
  { symbol: 'V', name: 'Visa Inc.', sector: 'Credit Services', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 284.10, avgDailyVolume: 7200000, intradayVolatility: 0.18, spreadBps: 1.3 },
  { symbol: 'MA', name: 'Mastercard Incorporated', sector: 'Credit Services', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 508.30, avgDailyVolume: 3100000, intradayVolatility: 0.19, spreadBps: 1.4 },
  { symbol: 'BAC', name: 'Bank of America Corporation', sector: 'Banks - Diversified', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 42.60, avgDailyVolume: 38000000, intradayVolatility: 0.22, spreadBps: 1.5 },
  { symbol: 'WFC', name: 'Wells Fargo & Company', sector: 'Banks - Diversified', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 63.80, avgDailyVolume: 16000000, intradayVolatility: 0.23, spreadBps: 1.6 },
  { symbol: 'GS', name: 'The Goldman Sachs Group, Inc.', sector: 'Capital Markets', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 522.40, avgDailyVolume: 2800000, intradayVolatility: 0.24, spreadBps: 1.7 },
  { symbol: 'MS', name: 'Morgan Stanley', sector: 'Capital Markets', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 118.70, avgDailyVolume: 8200000, intradayVolatility: 0.25, spreadBps: 1.7 },
  { symbol: 'BLK', name: 'BlackRock, Inc.', sector: 'Asset Management', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 994.50, avgDailyVolume: 900000, intradayVolatility: 0.22, spreadBps: 1.9 },
  { symbol: 'C', name: 'Citigroup Inc.', sector: 'Banks - Diversified', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 66.20, avgDailyVolume: 15000000, intradayVolatility: 0.25, spreadBps: 1.8 },
  { symbol: 'AXP', name: 'American Express Company', sector: 'Credit Services', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 271.80, avgDailyVolume: 3400000, intradayVolatility: 0.22, spreadBps: 1.5 },

  // --- HEALTHCARE & PHARMA ---
  { symbol: 'LLY', name: 'Eli Lilly and Company', sector: 'Drug Manufacturers', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 914.30, avgDailyVolume: 3800000, intradayVolatility: 0.26, spreadBps: 1.5 },
  { symbol: 'UNH', name: 'UnitedHealth Group Incorporated', sector: 'Healthcare Plans', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 592.10, avgDailyVolume: 3600000, intradayVolatility: 0.19, spreadBps: 1.4 },
  { symbol: 'JNJ', name: 'Johnson & Johnson', sector: 'Drug Manufacturers', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 162.40, avgDailyVolume: 7900000, intradayVolatility: 0.15, spreadBps: 1.2 },
  { symbol: 'ABBV', name: 'AbbVie Inc.', sector: 'Drug Manufacturers', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 188.70, avgDailyVolume: 6100000, intradayVolatility: 0.20, spreadBps: 1.4 },
  { symbol: 'MRK', name: 'Merck & Co., Inc.', sector: 'Drug Manufacturers', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 108.50, avgDailyVolume: 8400000, intradayVolatility: 0.18, spreadBps: 1.3 },
  { symbol: 'PFE', name: 'Pfizer Inc.', sector: 'Drug Manufacturers', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 28.70, avgDailyVolume: 34000000, intradayVolatility: 0.22, spreadBps: 1.6 },
  { symbol: 'TMO', name: 'Thermo Fisher Scientific Inc.', sector: 'Diagnostics & Research', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 564.80, avgDailyVolume: 1700000, intradayVolatility: 0.21, spreadBps: 1.8 },
  { symbol: 'ABT', name: 'Abbott Laboratories', sector: 'Medical Devices', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 116.30, avgDailyVolume: 5200000, intradayVolatility: 0.17, spreadBps: 1.3 },

  // --- CONSUMER & RETAIL GIANTS ---
  { symbol: 'WMT', name: 'Walmart Inc.', sector: 'Discount Stores', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 82.40, avgDailyVolume: 22000000, intradayVolatility: 0.16, spreadBps: 1.1 },
  { symbol: 'PG', name: 'The Procter & Gamble Company', sector: 'Household & Personal Products', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 169.50, avgDailyVolume: 7400000, intradayVolatility: 0.14, spreadBps: 1.1 },
  { symbol: 'COST', name: 'Costco Wholesale Corporation', sector: 'Discount Stores', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 910.60, avgDailyVolume: 2100000, intradayVolatility: 0.18, spreadBps: 1.3 },
  { symbol: 'HD', name: 'The Home Depot, Inc.', sector: 'Home Improvement Retail', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 402.80, avgDailyVolume: 4100000, intradayVolatility: 0.20, spreadBps: 1.3 },
  { symbol: 'KO', name: 'The Coca-Cola Company', sector: 'Beverages - Non-Alcoholic', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 67.20, avgDailyVolume: 14000000, intradayVolatility: 0.13, spreadBps: 1.0 },
  { symbol: 'PEP', name: 'PepsiCo, Inc.', sector: 'Beverages - Non-Alcoholic', assetClass: 'EQUITY', exchange: 'NASDAQ', defaultPrice: 172.40, avgDailyVolume: 5600000, intradayVolatility: 0.14, spreadBps: 1.2 },
  { symbol: 'MCD', name: "McDonald's Corporation", sector: 'Restaurants', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 298.50, avgDailyVolume: 3100000, intradayVolatility: 0.16, spreadBps: 1.2 },
  { symbol: 'NKE', name: 'NIKE, Inc.', sector: 'Footwear & Accessories', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 83.90, avgDailyVolume: 12000000, intradayVolatility: 0.28, spreadBps: 1.6 },

  // --- ENERGY & INDUSTRIALS ---
  { symbol: 'XOM', name: 'Exxon Mobil Corporation', sector: 'Oil & Gas Integrated', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 122.40, avgDailyVolume: 16500000, intradayVolatility: 0.22, spreadBps: 1.3 },
  { symbol: 'CVX', name: 'Chevron Corporation', sector: 'Oil & Gas Integrated', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 154.60, avgDailyVolume: 8200000, intradayVolatility: 0.23, spreadBps: 1.4 },
  { symbol: 'CAT', name: 'Caterpillar Inc.', sector: 'Farm & Heavy Construction Machinery', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 388.50, avgDailyVolume: 3200000, intradayVolatility: 0.26, spreadBps: 1.5 },
  { symbol: 'GE', name: 'General Electric Aerospace', sector: 'Aerospace & Defense', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 191.20, avgDailyVolume: 5600000, intradayVolatility: 0.27, spreadBps: 1.6 },
  { symbol: 'BA', name: 'The Boeing Company', sector: 'Aerospace & Defense', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 155.40, avgDailyVolume: 9800000, intradayVolatility: 0.38, spreadBps: 2.1 },
  { symbol: 'LMT', name: 'Lockheed Martin Corporation', sector: 'Aerospace & Defense', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 588.60, avgDailyVolume: 1400000, intradayVolatility: 0.19, spreadBps: 1.5 },
  { symbol: 'UNP', name: 'Union Pacific Corporation', sector: 'Railroads', assetClass: 'EQUITY', exchange: 'NYSE', defaultPrice: 242.80, avgDailyVolume: 2900000, intradayVolatility: 0.18, spreadBps: 1.4 },

  // --- MAJOR BENCHMARK ETFS ---
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', sector: 'Broad Market Equity', assetClass: 'ETF', exchange: 'NYSE', defaultPrice: 582.40, avgDailyVolume: 72000000, intradayVolatility: 0.14, spreadBps: 0.6 },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust (NASDAQ 100)', sector: 'Large-Cap Tech', assetClass: 'ETF', exchange: 'NASDAQ', defaultPrice: 494.60, avgDailyVolume: 44000000, intradayVolatility: 0.19, spreadBps: 0.7 },
  { symbol: 'IWM', name: 'iShares Russell 2000 ETF', sector: 'Small-Cap Equity', assetClass: 'ETF', exchange: 'NYSE', defaultPrice: 221.80, avgDailyVolume: 32000000, intradayVolatility: 0.24, spreadBps: 0.9 },
  { symbol: 'DIA', name: 'SPDR Dow Jones Industrial Average ETF', sector: 'Large-Cap Value', assetClass: 'ETF', exchange: 'NYSE', defaultPrice: 428.20, avgDailyVolume: 4200000, intradayVolatility: 0.13, spreadBps: 0.8 },
  { symbol: 'SMH', name: 'VanEck Semiconductor ETF', sector: 'Semiconductors', assetClass: 'ETF', exchange: 'NASDAQ', defaultPrice: 254.70, avgDailyVolume: 12000000, intradayVolatility: 0.36, spreadBps: 1.2 },
  { symbol: 'XLK', name: 'Technology Select Sector SPDR', sector: 'Technology Sector', assetClass: 'ETF', exchange: 'NYSE', defaultPrice: 228.40, avgDailyVolume: 7100000, intradayVolatility: 0.20, spreadBps: 0.8 },
  { symbol: 'XLF', name: 'Financial Select Sector SPDR', sector: 'Financials Sector', assetClass: 'ETF', exchange: 'NYSE', defaultPrice: 47.60, avgDailyVolume: 38000000, intradayVolatility: 0.17, spreadBps: 0.7 },
  { symbol: 'XLE', name: 'Energy Select Sector SPDR', sector: 'Energy Sector', assetClass: 'ETF', exchange: 'NYSE', defaultPrice: 91.20, avgDailyVolume: 16000000, intradayVolatility: 0.23, spreadBps: 0.9 },
  { symbol: 'GLD', name: 'SPDR Gold Shares', sector: 'Precious Metals', assetClass: 'ETF', exchange: 'NYSE', defaultPrice: 251.80, avgDailyVolume: 9500000, intradayVolatility: 0.15, spreadBps: 0.8 },

  // --- CRYPTO ASSETS ---
  { symbol: 'BTC-USD', name: 'Bitcoin (USD)', sector: 'Digital Currency / Store of Value', assetClass: 'CRYPTO', exchange: 'CRYPTO', defaultPrice: 80700.00, avgDailyVolume: 420000, intradayVolatility: 0.52, spreadBps: 0.9 },
  { symbol: 'ETH-USD', name: 'Ethereum (USD)', sector: 'Smart Contract Platform', assetClass: 'CRYPTO', exchange: 'CRYPTO', defaultPrice: 2375.00, avgDailyVolume: 1600000, intradayVolatility: 0.58, spreadBps: 1.4 },
  { symbol: 'SOL-USD', name: 'Solana (USD)', sector: 'High-Throughput L1', assetClass: 'CRYPTO', exchange: 'CRYPTO', defaultPrice: 102.50, avgDailyVolume: 6500000, intradayVolatility: 0.68, spreadBps: 1.8 },
  { symbol: 'BNB-USD', name: 'BNB (USD)', sector: 'Exchange & Ecosystem', assetClass: 'CRYPTO', exchange: 'CRYPTO', defaultPrice: 590.20, avgDailyVolume: 950000, intradayVolatility: 0.48, spreadBps: 1.6 },
  { symbol: 'XRP-USD', name: 'XRP (USD)', sector: 'Cross-Border Settlement', assetClass: 'CRYPTO', exchange: 'CRYPTO', defaultPrice: 0.54, avgDailyVolume: 150000000, intradayVolatility: 0.62, spreadBps: 2.2 },
  { symbol: 'DOGE-USD', name: 'Dogecoin (USD)', sector: 'Meme / Payment', assetClass: 'CRYPTO', exchange: 'CRYPTO', defaultPrice: 0.14, avgDailyVolume: 450000000, intradayVolatility: 0.74, spreadBps: 2.5 },
  { symbol: 'ADA-USD', name: 'Cardano (USD)', sector: 'Smart Contracts', assetClass: 'CRYPTO', exchange: 'CRYPTO', defaultPrice: 0.36, avgDailyVolume: 85000000, intradayVolatility: 0.64, spreadBps: 2.0 },
  { symbol: 'AVAX-USD', name: 'Avalanche (USD)', sector: 'L1 & Subnets', assetClass: 'CRYPTO', exchange: 'CRYPTO', defaultPrice: 27.80, avgDailyVolume: 12000000, intradayVolatility: 0.66, spreadBps: 2.2 },
  { symbol: 'LINK-USD', name: 'Chainlink (USD)', sector: 'Decentralized Oracle', assetClass: 'CRYPTO', exchange: 'CRYPTO', defaultPrice: 11.80, avgDailyVolume: 18000000, intradayVolatility: 0.61, spreadBps: 2.1 },
  { symbol: 'SUI-USD', name: 'Sui Network (USD)', sector: 'Move-based L1', assetClass: 'CRYPTO', exchange: 'CRYPTO', defaultPrice: 2.05, avgDailyVolume: 42000000, intradayVolatility: 0.76, spreadBps: 2.6 }
];
