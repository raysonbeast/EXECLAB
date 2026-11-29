"""
Real-Time Market Data Connector - Python Implementation
Fetches live market tape quotes for NYSE, NASDAQ, S&P 500, ETFs, and Crypto using Yahoo Finance API.
Zero external dependencies (uses standard library urllib & json).
"""

import json
import urllib.request
import urllib.parse
import time
from typing import Optional, Dict, Any

_quote_cache: Dict[str, Dict[str, Any]] = {}
CACHE_TTL_SECONDS = 5.0

def fetch_live_quote(symbol: str) -> Optional[Dict[str, Any]]:
    """
    Fetches real-time price, volume, high, low, and previous close.
    Caches for 5 seconds to comply with rate limits.
    """
    clean_symbol = symbol.strip().upper()
    now = time.time()

    if clean_symbol in _quote_cache:
        cached = _quote_cache[clean_symbol]
        if now < cached['expires']:
            return cached['data']

    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(clean_symbol)}?interval=1d&range=1d"
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }

    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=5.0) as resp:
            if resp.status == 200:
                body = resp.read().decode('utf-8')
                data = json.loads(body)
                result = data.get('chart', {}).get('result', [None])[0]
                if not result or 'meta' not in result:
                    return None

                meta = result['meta']
                price = float(meta.get('regularMarketPrice') or meta.get('chartPreviousClose') or 0.0)
                prev_close = float(meta.get('previousClose') or meta.get('chartPreviousClose') or price)
                day_high = float(meta.get('regularMarketDayHigh') or price)
                day_low = float(meta.get('regularMarketDayLow') or price)
                volume = float(meta.get('regularMarketVolume') or 10_000_000.0)

                quote = {
                    'symbol': clean_symbol,
                    'price': price,
                    'prev_close': prev_close,
                    'day_high': day_high,
                    'day_low': day_low,
                    'volume': volume,
                    'name': meta.get('shortName') or meta.get('longName') or clean_symbol,
                    'timestamp': now,
                    'source': 'Yahoo Finance Live Tape'
                }

                _quote_cache[clean_symbol] = {
                    'data': quote,
                    'expires': now + CACHE_TTL_SECONDS
                }
                return quote
    except Exception as e:
        # Fallback for offline / timeout
        pass

    return None
