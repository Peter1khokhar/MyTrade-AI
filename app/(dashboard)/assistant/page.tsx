'use client';

import { useEffect, useRef, useState } from 'react';
import { Bot, SendHorizontal } from 'lucide-react';
import { DecisionBadge } from '@/components/desk/decision-badge';
import { useDesk } from '@/lib/context/desk-context';
import type { DeskItem } from '@/lib/market/scan';
import { cn } from '@/lib/utils';

interface Message {
  id: number;
  who: 'you' | 'ai' | 'error';
  text: string;
  pair: string;
  item?: DeskItem;
  /** Written from the rules, because Gemini was not available */
  rules?: boolean;
}

export default function AssistantPage() {
  const { items, ticks } = useDesk();
  const [picked, setPicked] = useState('');
  const [text, setText] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const pair = picked || items?.[0]?.pair || 'EURUSD';
  const decision = items?.find((i) => i.pair === pair)?.desk?.decision;
  const ideas = [
    decision === 'WAIT' || decision === 'SKIP' ? `Why is ${pair} not a trade right now?` : `Why is ${pair} on ${decision === 'CANDIDATE' ? 'candidate' : decision ?? 'WAIT'}?`,
    'What is still missing?',
    'When would this idea be wrong?',
    'How did this strategy do in past testing?',
  ];

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, busy]);

  const ask = async (question: string) => {
    const q = question.trim();
    if (q.length < 3 || busy) return;
    setText('');
    setBusy(true);
    const add = (m: Omit<Message, 'id' | 'pair'>) => setMessages((all) => [...all, { ...m, id: all.length, pair }]);
    add({ who: 'you', text: q });
    try {
      const res = await fetch('/api/desk/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pair, question: q }) });
      const d = await res.json();
      add(d.success ? { who: 'ai', text: d.answer, item: d.item, rules: d.from === 'rules' } : { who: 'error', text: d.message });
    } catch {
      add({ who: 'error', text: 'Network error. Please ask again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-13rem)] max-w-3xl flex-col lg:min-h-[calc(100dvh-8.5rem)]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight lg:text-[28px]">AI assistant</h1>
          <p className="mt-1 text-sm text-slate-500">Answers come from the current analysis only, not from guesses.</p>
        </div>
        <label className="text-xs font-medium text-slate-500">
          Market
          <select value={pair} onChange={(e) => setPicked(e.target.value)} className="panel mt-1 block h-11 !rounded-[10px] px-3 text-sm font-semibold text-foreground">
            {(ticks.length ? ticks.map((t) => t.symbol) : [pair]).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex-1 space-y-4 py-6" aria-live="polite">
        {messages.length === 0 && (
          <div className="panel p-6">
            <Bot className="size-6 text-primary" />
            <p className="mt-3 text-sm font-medium">Ask about {pair}, in English or Hindi.</p>
            <p className="mt-1 text-sm text-slate-500">The assistant explains what the rules found. It cannot change a decision or promise a result.</p>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={cn('animate-arrive', m.who === 'you' && 'flex justify-end')}>
            {m.who === 'you' ? (
              <p className="max-w-[85%] rounded-2xl bg-secondary px-4 py-2.5 text-sm">{m.text}</p>
            ) : (
              <div className="panel max-w-[92%] p-4">
                {m.item?.desk && (
                  <p className="mb-2 flex items-center gap-2 text-xs font-semibold">
                    {m.pair} <DecisionBadge decision={m.item.desk.decision} side={m.item.desk.side} /> <span className="font-mono text-slate-500">{m.item.desk.score}/100</span>
                  </p>
                )}
                <p className={cn('whitespace-pre-line text-sm leading-relaxed', m.who === 'error' && 'text-short')}>{m.text}</p>
                {m.rules && <p className="mt-2 text-xs text-slate-500">Gemini is busy or off, so this is the plain answer from the rules.</p>}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="panel max-w-[92%] space-y-2 p-4" aria-label="Writing an answer">
            <div className="skeleton h-3.5 w-3/4" />
            <div className="skeleton h-3.5 w-1/2" />
          </div>
        )}
        <div ref={end} />
      </div>

      <div className="sticky bottom-20 space-y-3 bg-[var(--background)] pb-2 pt-1 lg:bottom-0 lg:pb-4">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide">
          {ideas.map((q) => (
            <button key={q} type="button" disabled={busy} onClick={() => ask(q)} className="h-11 shrink-0 rounded-[10px] border border-border px-3 text-xs font-medium transition-colors hover:bg-secondary disabled:opacity-60 lg:h-9">
              {q}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
          className="panel flex items-center gap-2 p-1.5"
        >
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder={`Ask about ${pair}`} aria-label="Your question" className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
          <button type="submit" disabled={busy || text.trim().length < 3} aria-label="Ask" className="btn-primary size-11 shrink-0">
            <SendHorizontal className="size-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
