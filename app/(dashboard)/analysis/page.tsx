'use client';

import { useState } from 'react';
import { Activity, BarChart3, Clock, Layers, Lightbulb, Loader2, Minus, ScrollText, ShieldAlert, Sparkles, Target, TrendingDown, TrendingUp, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { Chip, Empty, Notice, PageHeader, Section } from '@/components/ui/kit';
import { cn } from '@/lib/utils';


const PAIRS = [
  'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'NZDUSD', 'USDCAD',
  'XAUTUSD', 'PAXGUSD', 'XAGUSD', 'XCUUSD', 'USOIL', 'UKOIL',
  'BTCUSD', 'ETHUSD', 'NAS100', 'US30',
];

export default function AnalysisPage() {
  const [pair, setPair] = useState('EURUSD');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState<any>(null);

  const handleAnalyze = async () => {
    setIsLoading(true);
    setError('');
    setAnalysis(null);

    try {
      const res = await fetch('/api/analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pair }),
      });

      const data = await res.json();

      if (!data.success) {
        toast.error(data.message);
        setError(data.message);
        return;
      }

      setAnalysis(data);
      toast.success('Analysis complete!');
    } catch (err) {
      toast.error('Analysis failed, try again');
      setError('Analysis failed, try again');
    } finally {
      setIsLoading(false);
    }
  };

  const getBiasColor = (bias: string) => {
    if (bias === 'BULLISH') return 'bg-green-500/15 text-long';
    if (bias === 'BEARISH') return 'bg-red-500/15 text-short';
    return 'bg-amber-500/10 text-warning';
  };

  const a = analysis?.analysis;
  const BiasIcon = a?.marketBias === 'BULLISH' ? TrendingUp : a?.marketBias === 'BEARISH' ? TrendingDown : Minus;

  return (
    <div className="space-y-5">
      <PageHeader title="Market analysis" text="Multi-timeframe ICT/SMC analysis" />

      <section className="panel space-y-5 p-5" aria-label="Choose a pair">
        <div>
          <h2 className="mb-3 text-base font-semibold">Choose a pair</h2>
          <div className="flex flex-wrap gap-2">
            {PAIRS.map((p) => (
              <Chip key={p} active={pair === p} onClick={() => setPair(p)}>{p}</Chip>
            ))}
          </div>
        </div>
        {error && <Notice tone="bad">{error}</Notice>}
        <button type="button" onClick={handleAnalyze} disabled={isLoading} className="btn-primary h-12 w-full !text-[15px]">
          {isLoading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          {isLoading ? 'Running multi-timeframe analysis…' : `Analyze ${pair}`}
        </button>
      </section>

      {!analysis && !isLoading && <Empty icon={BarChart3} title="Your analysis will show here" text="Bias, key levels, structure, trade ideas and risks for the pair you choose." />}
      {isLoading && (
        <div className="panel space-y-4 p-5" aria-busy>
          <div className="skeleton h-16" />
          <div className="skeleton h-24" />
          <div className="skeleton h-40" />
        </div>
      )}

      {a && (
        <div className="animate-arrive space-y-4">
          <section className="panel glow-edge overflow-hidden" aria-label="Market bias">
            <div className={cn('flex flex-wrap items-center justify-between gap-4 p-5 lg:p-6', getBiasColor(a.marketBias))}>
              <div className="flex items-center gap-4">
                <span className="flex size-14 items-center justify-center rounded-full bg-background/50" aria-hidden><BiasIcon className="size-7" /></span>
                <div>
                  <p className="text-sm opacity-80">Market bias</p>
                  <h2 className="text-3xl font-semibold !text-current">{a.marketBias}</h2>
                  <p className="text-sm opacity-80">Strength: {a.biasStrength}</p>
                </div>
              </div>
              <div className="sm:text-right">
                <p className="text-sm opacity-80">Current price</p>
                <p className="text-3xl font-semibold tabular-nums">{analysis.currentPrice}</p>
              </div>
            </div>
            <dl className="grid grid-cols-3 divide-x divide-border border-t border-border text-center">
              {[
                ['RSI 15m', analysis.marketData.rsi15m],
                ['RSI 1h', analysis.marketData.rsi1h],
                ['RSI 4h', analysis.marketData.rsi4h],
              ].map(([label, value]) => (
                <div key={label} className="p-4">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Recommendation" icon={Target} className="glow-edge">
              <p className="text-sm leading-relaxed">{a.recommendation}</p>
            </Section>
            <Section title="Summary" icon={ScrollText}>
              <p className="text-sm leading-relaxed text-muted-foreground">{a.summary}</p>
            </Section>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {(
              [
                ['Alignment', a.timeframeAlignment, Target],
                ['Best session', a.bestSession, Clock],
                ['Volatility', a.volatility, Activity],
                ['Bias', a.biasStrength, Zap],
              ] as const
            ).map(([label, value, Icon]) => (
              <div key={label} className="panel p-4">
                <p className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="size-4 text-primary" aria-hidden /> {label}</p>
                <p className="mt-2 text-sm font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Support levels" icon={TrendingUp} tone="long">
              <Levels list={a.keyLevels?.support} prefix="S" tone="text-long" />
            </Section>
            <Section title="Resistance levels" icon={TrendingDown} tone="short">
              <Levels list={a.keyLevels?.resistance} prefix="R" tone="text-short" />
            </Section>
          </div>

          <Section title="ICT/SMC concepts" icon={Layers}>
            <dl className="grid gap-5 sm:grid-cols-2">
              {[
                ['Order blocks', a.ictConcepts?.orderBlocks],
                ['Fair value gaps', a.ictConcepts?.fairValueGaps],
                ['Liquidity', a.ictConcepts?.liquidity],
                ['Market structure', a.ictConcepts?.marketStructure],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm font-semibold text-primary">{label}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section title="Trade ideas" icon={Lightbulb}>
            <dl className="grid gap-3 lg:grid-cols-3">
              {[
                ['Scalping', a.tradeIdeas?.scalping],
                ['Intraday', a.tradeIdeas?.intraday],
                ['Swing', a.tradeIdeas?.swing],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-secondary p-4">
                  <dt className="text-sm font-semibold">{label}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </Section>

          {a.riskFactors?.length > 0 && (
            <Section title="Risk factors" icon={ShieldAlert} tone="wait">
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground marker:text-warning">
                {a.riskFactors.map((risk: string, i: number) => <li key={i}>{risk}</li>)}
              </ul>
            </Section>
          )}
        </div>
      )}
    </div>
  );
}

function Levels({ list, prefix, tone }: { list?: number[]; prefix: string; tone: string }) {
  if (!list?.length) return <p className="text-sm text-muted-foreground">No clear level right now.</p>;
  return (
    <ul className="divide-y divide-border">
      {list.map((level, i) => (
        <li key={i} className="flex justify-between py-2.5 text-sm">
          <span className="text-muted-foreground">{prefix}{i + 1}</span>
          <span className={cn('font-mono font-semibold', tone)}>{level}</span>
        </li>
      ))}
    </ul>
  );
}
