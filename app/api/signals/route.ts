import { NextResponse } from "next/server";
import YahooFinance from "yahoo-finance2";

const yahooFinance = new YahooFinance();

// ---------- CACHE (prevents rate limits) ----------
const cache = new Map<string, { data: any; time: number }>();
const CACHE_TIME = 30000;

// ---------- EMA ----------
function calculateEMA(values: number[], period: number) {
  const k = 2 / (period + 1);
  let ema = values[0];

  for (let i = 1; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }

  return ema;
}

// ---------- RSI ----------
function calculateRSI(values: number[], period = 14) {
  if (values.length < period + 1) return 50;

  let gains = 0;
  let losses = 0;

  for (let i = values.length - period; i < values.length; i++) {
    const diff = values[i] - values[i - 1];

    if (diff >= 0) gains += diff;
    else losses -= diff;
  }

  const rs = gains / (losses || 1);
  return 100 - 100 / (1 + rs);
}

// ---------- VOLATILITY ----------
function calculateVolatility(values: number[]) {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;

  const variance =
    values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;

  return Math.sqrt(variance) / mean;
}

// ---------- API ----------
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol = searchParams.get("symbol") || "AAPL";

    // ---------- CACHE ----------
    const cached = cache.get(symbol);

    if (cached && Date.now() - cached.time < CACHE_TIME) {
      return NextResponse.json(cached.data);
    }

    // ---------- FETCH MARKET DATA ----------
    const result: any = await yahooFinance.chart(symbol, {
      period1: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
      period2: new Date().toISOString(), // now
      interval: "5m",
    });

    const quotes = result?.quotes ?? [];

    if (!quotes.length) {
      throw new Error("No market data returned");
    }

    // ---------- CLOSE PRICES ----------
    const closes = quotes
      .map((q: any) => q.close)
      .filter((v: number) => Number.isFinite(v));

    const price = closes[closes.length - 1];

    // ---------- INDICATORS ----------
    const ema12 = calculateEMA(closes.slice(-50), 12);
    const ema26 = calculateEMA(closes.slice(-50), 26);
    const rsi = calculateRSI(closes);
    const volatility = calculateVolatility(closes.slice(-50));

    // ---------- SIGNAL ----------
    let signal = "HOLD";

    if (ema12 > ema26 && rsi > 55) signal = "BUY";
    if (ema12 < ema26 && rsi < 45) signal = "SELL";

    // ---------- CONFIDENCE ----------
    const trendStrength = Math.abs(ema12 - ema26) / price;
    const rsiStrength = Math.abs(50 - rsi) / 50;
    const volStrength = Math.min(volatility * 20, 1);

    let confidence =
      trendStrength * 0.5 + rsiStrength * 0.3 + volStrength * 0.2;

    if (!Number.isFinite(confidence)) confidence = 0.1;

    confidence = Math.min(Math.max(confidence, 0.1), 0.95);

    // ---------- RISK ----------
    let risk = "Low";

    if (volatility > 0.02) risk = "Medium";
    if (volatility > 0.04) risk = "High";

    // ---------- CHART CANDLES ----------
    const candles = quotes.map((q: any) => ({
      time: Math.floor(new Date(q.date).getTime() / 1000),
      open: q.open,
      high: q.high,
      low: q.low,
      close: q.close,
    }));

    // ---------- RESPONSE ----------
    const data = {
      symbol,
      price: Number(price.toFixed(2)),
      signal,
      confidence: Number(confidence.toFixed(2)),

      indicators: {
        ema12: Number(ema12.toFixed(2)),
        ema26: Number(ema26.toFixed(2)),
        rsi14: Number(rsi.toFixed(2)),
        volatility: Number(volatility.toFixed(4)),
        risk,
      },

      explanation: `rsi(${Math.round(
        rsi
      )}); ema12 ${ema12 > ema26 ? ">" : "<"} ema26; risk ${risk.toLowerCase()}`,

      candles,

      updatedAt: new Date().toISOString(),
    };

    cache.set(symbol, { data, time: Date.now() });

    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json(
      {
        error: "Failed to fetch market data",
        detail: err.message,
      },
      { status: 500 }
    );
  }
}