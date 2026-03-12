// lib/indicators.ts

export function ema(values: number[], period: number): number[] {
    if (values.length === 0) return [];
    const k = 2 / (period + 1);
    const out: number[] = [];
    let prev = values[0];
    out.push(prev);
  
    for (let i = 1; i < values.length; i++) {
      const v = values[i];
      const next = v * k + prev * (1 - k);
      out.push(next);
      prev = next;
    }
    return out;
  }
  
  export function rsi(values: number[], period = 14): number[] {
    if (values.length < period + 1) return [];
    const out: number[] = [];
  
    let gain = 0;
    let loss = 0;
  
    for (let i = 1; i <= period; i++) {
      const diff = values[i] - values[i - 1];
      if (diff >= 0) gain += diff;
      else loss -= diff;
    }
  
    let avgGain = gain / period;
    let avgLoss = loss / period;
  
    const rs = avgLoss === 0 ? 999 : avgGain / avgLoss;
    out[period] = 100 - 100 / (1 + rs);
  
    for (let i = period + 1; i < values.length; i++) {
      const diff = values[i] - values[i - 1];
      const g = diff > 0 ? diff : 0;
      const l = diff < 0 ? -diff : 0;
  
      avgGain = (avgGain * (period - 1) + g) / period;
      avgLoss = (avgLoss * (period - 1) + l) / period;
  
      const rs2 = avgLoss === 0 ? 999 : avgGain / avgLoss;
      out[i] = 100 - 100 / (1 + rs2);
    }
  
    // fill missing values with NaN so indexing stays aligned
    for (let i = 0; i < values.length; i++) {
      if (typeof out[i] !== "number") out[i] = NaN;
    }
  
    return out;
  }
  
  // simple volatility-based risk score using last N returns
  export function riskScore(closes: number[], lookback = 50) {
    const n = closes.length;
    if (n < lookback + 1) return { risk: "Unknown", volatility: NaN };
  
    const start = n - lookback - 1;
    const rets: number[] = [];
    for (let i = start + 1; i < n; i++) {
      const prev = closes[i - 1];
      const cur = closes[i];
      if (prev > 0) rets.push((cur - prev) / prev);
    }
  
    const mean = rets.reduce((a, b) => a + b, 0) / (rets.length || 1);
    const varr =
      rets.reduce((a, b) => a + (b - mean) * (b - mean), 0) /
      Math.max(1, rets.length - 1);
    const vol = Math.sqrt(varr);
  
    // thresholds are heuristic; we’ll tune later
    let risk: "Low" | "Medium" | "High" = "Low";
    if (vol > 0.02) risk = "High";
    else if (vol > 0.01) risk = "Medium";
  
    return { risk, volatility: vol };
  }