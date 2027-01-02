import type { IPrimitivePaneRenderer, ISeriesApi, ISeriesPrimitive, IChartApi, SeriesAttachedParameter, Time } from 'lightweight-charts';

export interface Zone {
  kind: 'FVG' | 'OB';
  type: 'BULLISH' | 'BEARISH';
  time: number;
  high: number;
  low: number;
}

/** Draws fair value gaps and order blocks as faint boxes from where they formed to the right edge. */
export class ZonesPrimitive implements ISeriesPrimitive<Time> {
  private chart: IChartApi | null = null;
  private series: ISeriesApi<'Candlestick'> | null = null;
  constructor(private zones: Zone[]) {}

  attached(p: SeriesAttachedParameter<Time>) {
    this.chart = p.chart as IChartApi;
    this.series = p.series as ISeriesApi<'Candlestick'>;
  }

  paneViews() {
    const renderer: IPrimitivePaneRenderer = {
      draw: (target) =>
        target.useMediaCoordinateSpace(({ context: c, mediaSize }) => {
          for (const z of this.zones) {
            const top = this.series?.priceToCoordinate(z.high);
            const bottom = this.series?.priceToCoordinate(z.low);
            if (top == null || bottom == null) continue;
            const x = Math.max(0, this.chart?.timeScale().timeToCoordinate(z.time as Time) ?? 0);
            const rgb = z.type === 'BULLISH' ? '52,217,138' : '255,85,128';
            c.fillStyle = `rgba(${rgb},0.10)`;
            c.fillRect(x, top, mediaSize.width - x, Math.max(1, bottom - top));
            c.fillStyle = `rgba(${rgb},0.9)`;
            c.font = '10px Poppins, Inter, sans-serif';
            c.fillText(z.kind === 'FVG' ? 'FVG' : 'Order block', x + 4, top - 3);
          }
        }),
    };
    return [{ zOrder: () => 'bottom' as const, renderer: () => renderer }];
  }
}
