"use client";

import { useEffect, useState } from "react";
import Chart from "@/components/Chart";

type Indicators = {
  ema12: number;
  ema26: number;
  rsi14: number;
  risk: string;
};

type SignalData = {
  symbol: string;
  price: number;
  signal: "BUY" | "SELL" | "HOLD";
  confidence: number;
  indicators: Indicators;
  explanation: string;
  candles: any[];
  updatedAt: string;
};

const WATCHLIST = ["AAPL", "TSLA", "NVDA", "MSFT", "BTC-USD"];

export default function Home() {
  const [symbol, setSymbol] = useState("AAPL");
  const [data, setData] = useState<SignalData | null>(null);
  const [scanner, setScanner] = useState<any[]>([]);

  async function fetchSignal(sym: string) {
    try {
      const res = await fetch(`/api/signals?symbol=${sym}`);
      const json = await res.json();
      return json;
    } catch (error) {
      console.error(`Failed to fetch ${sym}:`, error);
      return null;
    }
  }

  async function loadMain(sym: string) {
    const result = await fetchSignal(sym);
    if (result && !result.error) {
      setData(result);
    }
  }

  async function loadScanner() {
    const results = await Promise.all(
      WATCHLIST.map(async (s) => {
        const r = await fetchSignal(s);

        return {
          symbol: s,
          signal: r?.signal || "-",
          price: r?.price || "-",
        };
      })
    );

    setScanner(results);
  }

  useEffect(() => {
    loadMain(symbol);
    loadScanner();
  }, [symbol]);

  useEffect(() => {
    const interval = setInterval(() => {
      loadMain(symbol);
      loadScanner();
    }, 15000);

    return () => clearInterval(interval);
  }, [symbol]);

  function signalColor(signal: string) {
    if (signal === "BUY") return "text-green-400";
    if (signal === "SELL") return "text-red-400";
    return "text-yellow-400";
  }

  if (!data) {
    return (
      <main className="min-h-screen bg-[#020617] text-white flex items-center justify-center">
        <div className="text-lg text-gray-400">Loading Sentinel AI...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#020617] text-white flex gap-8 p-10">
      {/* LEFT SIDE — MARKET SCANNER */}
      <div className="w-64 bg-[#030b1a] rounded-xl p-6 border border-[#1f2937]">
        <h2 className="text-gray-400 mb-4 text-sm uppercase tracking-wide">
          Market Scanner
        </h2>

        <div className="space-y-2">
          {scanner.map((item) => (
            <div
              key={item.symbol}
              onClick={() => setSymbol(item.symbol)}
              className={`flex justify-between items-center py-3 px-3 rounded-lg cursor-pointer transition hover:bg-[#0f172a] ${
                symbol === item.symbol ? "bg-[#0f172a]" : ""
              }`}
            >
              <div>
                <div className="font-medium">{item.symbol}</div>
                <div className="text-xs text-gray-500">${item.price}</div>
              </div>

              <span
                className={
                  item.signal === "BUY"
                    ? "text-green-400 font-semibold"
                    : item.signal === "SELL"
                    ? "text-red-400 font-semibold"
                    : item.signal === "HOLD"
                    ? "text-yellow-400 font-semibold"
                    : "text-gray-500"
                }
              >
                {item.signal}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* RIGHT SIDE — MAIN DASHBOARD */}
      <div className="flex-1 bg-[#030b1a] rounded-xl p-8 border border-[#1f2937]">
        {/* HEADER */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-indigo-400">Sentinel AI</h1>
            <p className="text-sm text-gray-500 mt-1">
              AI-powered market intelligence dashboard
            </p>
          </div>

          <div className="text-right">
            <div className="text-2xl font-bold">${data.price}</div>
            <div className="text-gray-400 text-sm">
              Updated {new Date(data.updatedAt).toLocaleTimeString()}
            </div>
          </div>
        </div>

        {/* SYMBOL */}
        <h2 className="text-xl mt-8 font-semibold">{data.symbol}</h2>

        {/* SIGNAL + CONFIDENCE */}
        <div className="mt-3">
          <div className="flex gap-8 items-center mb-2">
            <div>
              Signal:{" "}
              <span className={`font-bold ${signalColor(data.signal)}`}>
                {data.signal}
              </span>
            </div>

            <div>
              Confidence:{" "}
              <span className="font-semibold">
                {Math.round(data.confidence * 100)}%
              </span>
            </div>
          </div>

          {/* CONFIDENCE BAR */}
          <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-2 bg-indigo-500 rounded-full transition-all duration-500"
              style={{ width: `${data.confidence * 100}%` }}
            />
          </div>
        </div>

        {/* INDICATORS */}
        <div className="grid grid-cols-4 gap-6 mt-8">
          <Indicator title="RSI" value={data.indicators.rsi14} />
          <Indicator title="EMA12" value={data.indicators.ema12} />
          <Indicator title="EMA26" value={data.indicators.ema26} />
          <Indicator title="Risk" value={data.indicators.risk} />
        </div>

        {/* AI ANALYSIS */}
        <div className="bg-[#020617] rounded-xl p-6 mt-8 border border-[#1f2937]">
          <h3 className="text-gray-400 mb-2 text-sm uppercase tracking-wide">
            AI Market Analysis
          </h3>

          <p className="text-gray-300 text-sm leading-6">
            {data.explanation}
          </p>
        </div>

        {/* CHART */}
        <div className="mt-8 bg-[#020617] rounded-xl p-4 border border-[#1f2937]">
          <h3 className="text-gray-400 mb-3 text-sm uppercase tracking-wide">
            Price Chart
          </h3>

          {data.candles && data.candles.length > 0 ? (
            <Chart candles={data.candles} signal={data.signal} />
          ) : (
            <div className="text-gray-500 text-sm">No chart data available.</div>
          )}
        </div>
      </div>
    </main>
  );
}

function Indicator({ title, value }: { title: string; value: any }) {
  return (
    <div className="bg-[#020617] p-4 rounded-lg border border-[#1f2937]">
      <p className="text-sm text-gray-400">{title}</p>
      <p className="text-lg font-semibold mt-1">{value}</p>
    </div>
  );
}