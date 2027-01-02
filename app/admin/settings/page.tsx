'use client';

import { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PAYMENTS_ENABLED } from '@/lib/payment/enabled';
import type { PublicSettings } from '@/lib/app-settings';

const FIELDS: { key: keyof PublicSettings; label: string; placeholder: string; hint: string; type: string }[] = [
  { key: 'supportEmail', label: 'Support email', placeholder: 'help@yourdomain.com', hint: 'Shown in the footer and on the Privacy and Terms pages.', type: 'email' },
  { key: 'telegramUrl', label: 'Telegram channel', placeholder: 'https://t.me/yourchannel', hint: 'Shown in the footer. Leave empty to hide it.', type: 'url' },
  { key: 'twitterUrl', label: 'X (Twitter)', placeholder: 'https://x.com/yourname', hint: 'Shown in the footer. Leave empty to hide it.', type: 'url' },
];

export default function AdminSettingsPage() {
  const [form, setForm] = useState<PublicSettings | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => (d.success ? setForm(d.settings) : setError(d.message)))
      .catch(() => setError('Settings could not be loaded. Check your connection and reload.'));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const d = await (await fetch('/api/admin/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })).json();
      if (d.success) {
        setForm(d.settings);
        toast.success('Settings saved');
      } else toast.error(d.message);
    } catch {
      toast.error('Network error. Nothing was saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl lg:text-[28px] font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Contact details visitors see on the public pages.</p>
      </div>
      <form onSubmit={save} className="panel space-y-5 p-5">
        {error ? (
          <p className="text-sm text-short">{error}</p>
        ) : !form ? (
          [0, 1, 2].map((i) => <div key={i} className="skeleton h-16" />)
        ) : (
          <>
            {FIELDS.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label htmlFor={f.key}>{f.label}</Label>
                <Input id={f.key} type={f.type} value={form[f.key]} placeholder={f.placeholder} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} className="h-11" />
                <p className="text-xs text-muted-foreground">{f.hint}</p>
              </div>
            ))}
            <button type="submit" disabled={saving} className="btn-primary h-11 px-5">
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save changes
            </button>
          </>
        )}
      </form>
      <section className="panel p-5 text-sm">
        <h2 className="text-[17px] font-semibold">Payments and plans</h2>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          {PAYMENTS_ENABLED
            ? 'Razorpay payments are on. Prices and keys are kept in the code and in the Vercel settings, not here.'
            : 'Payments are off while the app is being tested, and every feature is free. Prices and Razorpay keys are kept in the code and in the Vercel settings, not here.'}
        </p>
      </section>
    </div>
  );
}
