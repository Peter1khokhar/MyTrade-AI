'use client';

import { useEffect, useState } from 'react';
import { Award, BookOpen, Brain, Crosshair, Lightbulb, Loader2, Sparkles, Target, TrendingDown, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { Empty, Loading, Notice, PageHeader, Row, Section, Stat } from '@/components/ui/kit';
import { cn } from '@/lib/utils';


interface LearningLog {
  _id: string;
  promptVersion: number;
  tradesAnalyzed: number;
  wins: number;
  losses: number;
  winRate: number;
  avgPips: number;
  totalPips: number;
  bestPair: string;
  bestPairWinRate: number;
  worstPair: string;
  worstPairWinRate: number;
  bestStrategy: string;
  worstStrategy: string;
  lessons: string[];
  improvements: string[];
  refinedPromptSummary: string;
  createdAt: string;
}

export default function LearningPage() {
  const [logs, setLogs] = useState<LearningLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const fetchLearningHistory = async () => {
    try {
      const res = await fetch('/api/learning/history');
      const data = await res.json();

      if (data.success) {
        setLogs(data.logs);
      }
    } catch (error) {
      console.error('Failed to fetch learning history:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLearningHistory();
  }, []);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setError('');

    try {
      const res = await fetch('/api/learning/analyze', { method: 'POST' });
      const data = await res.json();

      if (!data.success) {
        toast.error(data.message);
        setError(data.message);
        return;
      }

      toast.success('Learning analysis complete!');
      fetchLearningHistory();
    } catch (err) {
      toast.error('Analysis failed, try again');
      setError('Analysis failed, try again');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const latestLog = logs[0];

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI learning"
        text="The AI learns from your closed trades to improve future signals"
        action={
          <button type="button" onClick={handleAnalyze} disabled={isAnalyzing} className="btn-primary h-11 px-5">
            {isAnalyzing ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {isAnalyzing ? 'Analyzing…' : 'Run learning analysis'}
          </button>
        }
      />

      {error && <Notice tone="bad">{error}</Notice>}
      {isLoading && <Loading />}

      {!isLoading && logs.length === 0 && (
        <Empty icon={Brain} title="Ready to start learning" text="The AI needs at least 3 closed trades to find patterns. Then press “Run learning analysis”." />
      )}

      {!isLoading && latestLog && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <Stat label="Win rate" value={`${latestLog.winRate}%`} icon={Award} tone={latestLog.winRate >= 50 ? 'long' : 'short'} />
            <Stat label="Trades" value={latestLog.tradesAnalyzed} icon={Target} />
            <Stat label="Average pips" value={`${latestLog.avgPips > 0 ? '+' : ''}${latestLog.avgPips}`} icon={latestLog.avgPips > 0 ? TrendingUp : TrendingDown} tone={latestLog.avgPips > 0 ? 'long' : 'short'} />
            <Stat label="Version" value={`v${latestLog.promptVersion}`} icon={BookOpen} />
          </div>

          {latestLog.refinedPromptSummary && (
            <Section title="Current focus" icon={Crosshair} className="glow-edge">
              <p className="text-sm leading-relaxed">{latestLog.refinedPromptSummary}</p>
            </Section>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Best performing" icon={TrendingUp} tone="long">
              <Row label="Best pair">{latestLog.bestPair} ({latestLog.bestPairWinRate}% won)</Row>
              <Row label="Best strategy">{latestLog.bestStrategy || 'N/A'}</Row>
            </Section>
            <Section title="Worst performing" icon={TrendingDown} tone="short">
              <Row label="Worst pair">{latestLog.worstPair} ({latestLog.worstPairWinRate}% won)</Row>
              <Row label="Worst strategy">{latestLog.worstStrategy || 'N/A'}</Row>
            </Section>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Section title="Lessons learned" text="Patterns the AI found in your trades" icon={Brain}>
              <Points list={latestLog.lessons} />
            </Section>
            <Section title="Improvements to apply" text="These adjustments are applied to your future signals automatically" icon={Lightbulb}>
              <Points list={latestLog.improvements} />
            </Section>
          </div>

          <Section title="Learning history" text="Past analysis records" icon={BookOpen}>
            <ul className="space-y-2">
              {logs.map((log, i) => (
                <li key={log._id} className={cn('flex items-center justify-between gap-3 rounded-xl border p-3', i === 0 ? 'border-primary/40 bg-primary/10' : 'border-border bg-secondary/60')}>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold', i === 0 ? 'bg-primary text-primary-foreground' : 'bg-secondary')}>v{log.promptVersion}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{log.tradesAnalyzed} trades analyzed</p>
                      <p className="text-xs text-muted-foreground">{formatDate(log.createdAt)}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn('text-sm font-semibold', log.winRate >= 60 ? 'text-long' : log.winRate >= 40 ? 'text-warning' : 'text-short')}>{log.winRate}% won</p>
                    <p className="text-xs text-muted-foreground">{log.lessons.length} lessons</p>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
    </div>
  );
}

function Points({ list }: { list: string[] }) {
  return (
    <ul className="space-y-3">
      {list.map((text, i) => (
        <li key={i} className="flex gap-3 text-sm leading-relaxed">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
          {text}
        </li>
      ))}
    </ul>
  );
}
