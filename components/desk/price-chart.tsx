'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CandlestickSeries,
  createChart,
  createSeriesMarkers,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { Layers, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { useTheme } from 'next-themes';
import type { TradeLevels } from '@/lib/ai/signal-levels';
import { adx, atr, macd, rsi } from '@/lib/indicators/series';
import { cn } from '@/lib/utils';
import { ZonesPrimitive, type Zone } from './zones';

const TIMEFRAMES = [
  ['1m', '1M'],
  ['5m', '5M'],
  ['15m', '15M'],
  ['1h', '1H'],
  ['4h', '4H'],
  ['1d', '1D'],
] as const;

interface Point { time: number; value: number }
interface ChartData {
  key: string;
  precision: number;
  bars: { time: number; open: number; high: number; low: number; close: number }[];
  volume: Point[] | null;
  ema20: Point[];
  ema50: Point[];
  ema200: Point[];
  resistance: number[];
  support: number[];
  events: { type: 'BOS' | 'CHoCH'; direction: 'BULLISH' | 'BEARISH'; time: number }[];
  zones: Zone[];
}

const EMAS = [
  { key: 'ema20', label: 'EMA 20', color: '--line-fast' },
  { key: 'ema50', label: 'EMA 50', color: '--line-mid' },
  { key: 'ema200', label: 'EMA 200', color: '--line-slow' },
] as const;

const INDICATORS = ['RSI', 'MACD', 'ATR', 'ADX'] as const;
type Indicator = (typeof INDICATORS)[number];
/** What each one says, in a few words for the legend */
const HINT: Record<Indicator, string> = { RSI: 'over 70 stretched up, under 30 stretched down', MACD: 'momentum', ATR: 'usual size of a candle', ADX: 'above 25 means a real trend' };

/** The newest candles, as many as fit without becoming too thin to read */
const latest = (count: number, width: number) => ({ from: count - Math.max(40, Math.min(120, Math.round(width / 8))), to: count + 6 });

const line = <T,>(points: T[]) => points as unknown as (T & { time: UTCTimestamp })[];

export function PriceChart({ pair, price, levels, compact, startTf = '15m' }: { pair: string; price: number | null; levels: Pick<TradeLevels, 'entry' | 'stopLoss' | 'takeProfit1' | 'takeProfit2'> | null; /** Small preview without indicator panes */ compact?: boolean; startTf?: string }) {
  const [tf, setTf] = useState(startTf);
  const [indicator, setIndicator] = useState<Indicator | null>(null);
  const [data, setData] = useState<ChartData | null>(null);
  const [error, setError] = useState('');
  const [structure, setStructure] = useState(true);
  const [full, setFull] = useState(false);
  const { resolvedTheme } = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const candles = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const nowLine = useRef<IPriceLine | null>(null);
  const view = useRef<{ key: string; range: { from: number; to: number } } | null>(null);
  const key = `${pair}:${tf}`;

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.visibilityState !== 'visible') return;
      fetch(`/api/market/candles?pair=${pair}&tf=${tf}`)
        .then((r) => r.json())
        .then((d) => {
          if (!alive) return;
          if (!d.success) return setError(d.message);
          setError('');
          // The same candles come back until a new one closes; keeping the object avoids redrawing.
          setData((old) => (old?.key === key && old.bars[old.bars.length - 1].time === d.bars[d.bars.length - 1].time ? old : { ...d, key }));
        })
        .catch(() => alive && setError('The chart could not be loaded. It will be tried again.'));
    };
    load();
    const id = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [pair, tf, key]);

  const ready = data?.key === key;

  useEffect(() => {
    if (!box.current || !data || !ready) return;
    const css = getComputedStyle(document.documentElement);
    const v = (n: string) => css.getPropertyValue(n).trim();
    const up = v('--long');
    const down = v('--short');
    const c = createChart(box.current, {
      autoSize: true,
      layout: { panes: { separatorColor: v('--border'), enableResize: false }, background: { color: 'transparent' }, textColor: v('--muted-foreground'), fontFamily: 'Inter, sans-serif', fontSize: 11 },
      grid: { vertLines: { visible: false }, horzLines: { color: v('--border') + '80' } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: v('--border') },
      timeScale: { borderColor: v('--border'), timeVisible: tf !== '1d', rightOffset: 6 },
    });
    const s = c.addSeries(CandlestickSeries, {
      upColor: up,
      downColor: down,
      wickUpColor: up,
      wickDownColor: down,
      borderVisible: false,
      lastValueVisible: false,
      priceLineVisible: false,
      priceFormat: { type: 'price', precision: data.precision, minMove: 10 ** -data.precision },
    });
    s.setData(line(data.bars));
    if (data.volume) {
      const h = c.addSeries(HistogramSeries, { priceScaleId: '', color: v('--muted-foreground') + '40', lastValueVisible: false, priceLineVisible: false, priceFormat: { type: 'volume' } });
      h.priceScale().applyOptions({ scaleMargins: { top: 0.86, bottom: 0 } });
      h.setData(line(data.volume));
    }
    for (const e of EMAS) {
      const l = c.addSeries(LineSeries, { color: v(e.color), lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
      l.setData(line(data[e.key]));
    }
    if (structure) {
      for (const p of data.resistance) s.createPriceLine({ price: p, color: down + '90', lineWidth: 1, lineStyle: LineStyle.Dotted, axisLabelVisible: false, title: 'Resistance' });
      for (const p of data.support) s.createPriceLine({ price: p, color: up + '90', lineWidth: 1, lineStyle: LineStyle.Dotted, axisLabelVisible: false, title: 'Support' });
      s.attachPrimitive(new ZonesPrimitive(data.zones));
      createSeriesMarkers(
        s,
        data.events.map((e) => ({
          time: e.time as UTCTimestamp,
          position: e.direction === 'BULLISH' ? ('belowBar' as const) : ('aboveBar' as const),
          shape: e.direction === 'BULLISH' ? ('arrowUp' as const) : ('arrowDown' as const),
          color: e.direction === 'BULLISH' ? up : down,
          text: e.type,
        }))
      );
    }
    if (indicator) {
      const add = (values: (number | null)[], color: string) => {
        const l = c.addSeries(LineSeries, { color, lineWidth: 1, priceLineVisible: false, crosshairMarkerVisible: false, priceFormat: { type: 'price', precision: indicator === 'RSI' || indicator === 'ADX' ? 1 : data.precision, minMove: 10 ** -(indicator === 'RSI' || indicator === 'ADX' ? 1 : data.precision) } }, 1);
        l.setData(line(data.bars.flatMap((b, i) => (values[i] === null ? [] : [{ time: b.time, value: values[i]! }]))));
        return l;
      };
      const level = (l: ReturnType<typeof add>, p: number) => l.createPriceLine({ price: p, color: v('--border'), lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: '' });
      if (indicator === 'MACD') {
        const m = macd(data.bars);
        const h = c.addSeries(HistogramSeries, { lastValueVisible: false, priceLineVisible: false, priceFormat: { type: 'price', precision: data.precision, minMove: 10 ** -data.precision } }, 1);
        h.setData(line(data.bars.flatMap((b, i) => (m.hist[i] === null ? [] : [{ time: b.time, value: m.hist[i]!, color: (m.hist[i]! >= 0 ? up : down) + '80' }]))));
        add(m.macd, v('--line-mid'));
        add(m.signal, v('--line-fast'));
      } else {
        const l = add(indicator === 'RSI' ? rsi(data.bars) : indicator === 'ATR' ? atr(data.bars) : adx(data.bars), v('--line-mid'));
        if (indicator === 'RSI') [30, 70].forEach((p) => level(l, p));
        if (indicator === 'ADX') level(l, 25);
      }
      c.panes()[0].setStretchFactor(3);
      c.panes()[1].setStretchFactor(1);
    }
    // A new candle or a theme change must not throw away the user's zoom.
    if (view.current?.key === data.key) c.timeScale().setVisibleLogicalRange(view.current.range);
    else c.timeScale().setVisibleLogicalRange(latest(data.bars.length, box.current.clientWidth));
    c.timeScale().subscribeVisibleLogicalRangeChange((r) => {
      if (r) view.current = { key: data.key, range: { from: r.from, to: r.to } };
    });
    chart.current = c;
    candles.current = s;
    nowLine.current = null;
    return () => {
      chart.current = null;
      candles.current = null;
      c.remove();
    };
  }, [data, ready, structure, resolvedTheme, tf, indicator]);

  // Trade plan and live price are added on top, without redrawing the chart.
  useEffect(() => {
    const s = candles.current;
    if (!s || !levels) return;
    const css = getComputedStyle(document.documentElement);
    const add = (p: number, color: string, title: string) => s.createPriceLine({ price: p, color, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title });
    const long = css.getPropertyValue('--long').trim();
    const lines = [
      add(levels.entry, css.getPropertyValue('--primary').trim(), 'Entry'),
      add(levels.stopLoss, css.getPropertyValue('--short').trim(), 'Stop'),
      add(levels.takeProfit1, long, 'Target 1'),
      add(levels.takeProfit2, long, 'Target 2'),
    ];
    return () => {
      if (candles.current === s) lines.forEach((l) => s.removePriceLine(l));
    };
  }, [levels, data, ready, structure, resolvedTheme, indicator]);

  useEffect(() => {
    const s = candles.current;
    if (!s || price === null || !ready) return;
    if (nowLine.current) nowLine.current.applyOptions({ price });
    else nowLine.current = s.createPriceLine({ price, color: getComputedStyle(document.documentElement).getPropertyValue('--muted-foreground').trim(), lineWidth: 1, lineStyle: LineStyle.Solid, axisLabelVisible: true, title: 'Now' });
  }, [price, data, ready, structure, resolvedTheme, indicator]);

  useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false);
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = '';
    };
  }, [full]);

  const tool = 'inline-flex size-11 items-center justify-center rounded-[9px] text-slate-500 transition-colors hover:bg-secondary hover:text-foreground lg:size-8';
  return (
    <section className={cn('panel flex min-w-0 flex-col overflow-hidden', full && 'fixed inset-0 z-50 !rounded-none')} aria-label={`${pair} chart`}>
      <header className="flex items-center gap-1 border-b border-border px-2 py-2 lg:px-3">
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto scrollbar-hide" role="radiogroup" aria-label="Timeframe">
          {TIMEFRAMES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={tf === value}
              onClick={() => setTf(value)}
              className={cn(
                'h-11 min-w-11 shrink-0 rounded-[9px] px-2.5 text-xs font-semibold transition-colors lg:h-8 lg:min-w-0',
                tf === value ? 'bg-primary text-primary-foreground' : 'text-slate-500 hover:bg-secondary hover:text-foreground'
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {!compact && (
          <select
            value={indicator ?? ''}
            onChange={(e) => setIndicator((e.target.value || null) as Indicator | null)}
            aria-label="Indicator below the chart"
            className={cn('h-11 shrink-0 rounded-[9px] border-0 bg-transparent px-2 text-xs font-medium outline-none [&>option]:bg-popover lg:h-8', indicator ? '!bg-secondary text-foreground' : 'text-slate-500')}
          >
            <option value="">Indicator</option>
            {INDICATORS.map((i) => <option key={i}>{i}</option>)}
          </select>
        )}
        <button
          type="button"
          aria-pressed={structure}
          aria-label="Levels and zones"
          onClick={() => setStructure(!structure)}
          className={cn('inline-flex h-11 min-w-11 shrink-0 items-center justify-center rounded-[9px] px-2.5 text-xs font-medium transition-colors lg:h-8', structure ? 'bg-secondary text-foreground' : 'text-slate-500 hover:text-foreground')}
        >
          <Layers className="size-4 sm:hidden" />
          <span className="max-sm:hidden">Levels and zones</span>
        </button>
        <button type="button" className={cn(tool, 'max-sm:hidden')} aria-label="Reset zoom" onClick={() => data && box.current && chart.current?.timeScale().setVisibleLogicalRange(latest(data.bars.length, box.current.clientWidth))}>
          <RotateCcw className="size-4" />
        </button>
        <button type="button" className={tool} aria-label={full ? 'Close full screen' : 'Full screen'} onClick={() => setFull(!full)}>
          {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      </header>
      <div className={cn('relative flex-1', compact ? 'min-h-[260px]' : 'min-h-[300px]')}>
        {ready ? (
          <div key={key} ref={box} className="absolute inset-0 animate-page" />
        ) : error ? (
          <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm text-slate-500">{error}</p>
        ) : (
          <div className="absolute inset-4 skeleton" aria-label="Loading chart" />
        )}
      </div>
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2 text-[11px] text-slate-500">
        {EMAS.map((e) => (
          <span key={e.key} className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3 rounded" style={{ background: `var(${e.color})` }} /> {e.label}
          </span>
        ))}
        {indicator && <span>{indicator}: {HINT[indicator]}</span>}
        <span className="ml-auto max-sm:hidden">Closed candles, times in UTC</span>
      </footer>
    </section>
  );
}
