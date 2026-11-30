"""
Real-Time Market Data Connector - Python Implementation
Fetches live market tape quotes for NYSE, NASDAQ, S&P 500, ETFs, and Crypto using configurable market data endpoint.
Zero external dependencies (uses standard library urllib & json).
"""

import json
import os
import re
import time
import urllib.parse
import urllib.request
from typing import Optional, Dict, Any

_quote_cache: Dict[str, Dict[str, Any]] = {}
CACHE_TTL_SECONDS = 5.0
_SYMBOL_PATTERN = re.compile(r'^[A-Z0-9.\-=^]{1,20}$')

DEFAULT_MARKET_DATA_BASE_URL = 'https://query1.finance.yahoo.com'
ALLOWED_HOSTS = {
    h.strip().lower()
    for h in os.environ.get('MARKET_DATA_ALLOWED_HOSTS', 'query1.finance.yahoo.com,query2.finance.yahoo.com').split(',')
    if h.strip()
}


def _resolve_market_data_base_url() -> str:
    configured = os.environ.get('MARKET_DATA_API_BASE_URL', DEFAULT_MARKET_DATA_BASE_URL).strip()
    parsed = urllib.parse.urlparse(configured)
    if parsed.scheme != 'https' or (parsed.hostname or '').lower() not in ALLOWED_HOSTS:
        return DEFAULT_MARKET_DATA_BASE_URL
    return f"{parsed.scheme}://{parsed.netloc}"


MARKET_DATA_API_BASE_URL = _resolve_market_data_base_url()


def fetch_live_quote(symbol: str) -> Optional[Dict[str, Any]]:
    """
    Fetches real-time price, volume, high, low, and previous close.
    Caches for 5 seconds to comply with rate limits.
    """
    clean_symbol = symbol.strip().upper()
    if not _SYMBOL_PATTERN.match(clean_symbol):
        return None

    now = time.time()

    if clean_symbol in _quote_cache:
        cached = _quote_cache[clean_symbol]
        if now < cached['expires']:
            return cached['data']

    url = f"{MARKET_DATA_API_BASE_URL}/v8/finance/chart/{urllib.parse.quote(clean_symbol)}?interval=1d&range=1d"
    headers = {
        'User-Agent': 'ExecLab-MarketData/1.0'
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
    except Exception:
        # Fallback for offline / timeout
        pass

    return None
