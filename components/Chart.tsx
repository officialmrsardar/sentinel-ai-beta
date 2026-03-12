"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  ColorType,
  CandlestickSeries,
  LineSeries,
  createSeriesMarkers,
  UTCTimestamp,
} from "lightweight-charts";

type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export default function Chart({
  candles,
  signal,
}: {
  candles: Candle[];
  signal?: string;
}) {
  const chartContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chartContainerRef.current || !candles?.length) return;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 450,
      layout: {
        background: { type: ColorType.Solid, color: "#020617" },
        textColor: "#9CA3AF",
      },
      grid: {
        vertLines: { color: "#111827" },
        horzLines: { color: "#111827" },
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries);

    candleSeries.setData(
      candles.map((candle) => ({
        time: candle.time as UTCTimestamp,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
      }))
    );

    const ema12Series = chart.addSeries(LineSeries, {
      color: "#22c55e",
      lineWidth: 2,
    });

    const ema26Series = chart.addSeries(LineSeries, {
      color: "#6366f1",
      lineWidth: 2,
    });

    function calculateEMA(data: Candle[], period: number) {
      const k = 2 / (period + 1);
      let ema = data[0].close;

      return data.map((candle, i) => {
        if (i === 0) {
          return { time: candle.time as UTCTimestamp, value: candle.close };
        }

        ema = candle.close * k + ema * (1 - k);

        return {
          time: candle.time as UTCTimestamp,
          value: ema,
        };
      });
    }

    const ema12 = calculateEMA(candles, 12);
    const ema26 = calculateEMA(candles, 26);

    ema12Series.setData(ema12);
    ema26Series.setData(ema26);

    function calculateRSI(data: Candle[], period = 14) {
      const rsi: any[] = [];

      for (let i = period; i < data.length; i++) {
        let gains = 0;
        let losses = 0;

        for (let j = i - period + 1; j <= i; j++) {
          const diff = data[j].close - data[j - 1].close;

          if (diff >= 0) gains += diff;
          else losses -= diff;
        }

        const rs = gains / (losses || 1);
        const value = 100 - 100 / (1 + rs);

        rsi.push({
          time: data[i].time,
          value,
        });
      }

      return rsi;
    }

    const rsiSeries = chart.addSeries(LineSeries, {
      color: "#f59e0b",
      lineWidth: 2,
      priceScaleId: "rsi",
    });

    const rsi = calculateRSI(candles);

    rsiSeries.setData(rsi);

    if (signal) {
      const last = candles[candles.length - 1];

      createSeriesMarkers(candleSeries, [
        {
          time: last.time as UTCTimestamp,
          position: signal === "BUY" ? "belowBar" : "aboveBar",
          color: signal === "BUY" ? "#22c55e" : "#ef4444",
          shape: signal === "BUY" ? "arrowUp" : "arrowDown",
          text: signal,
        },
      ]);
    }

    const handleResize = () => {
      if (!chartContainerRef.current) return;

      chart.applyOptions({
        width: chartContainerRef.current.clientWidth,
      });
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [candles, signal]);

  return (
    <div
      ref={chartContainerRef}
      className="w-full h-[450px] rounded-xl"
    />
  );
}