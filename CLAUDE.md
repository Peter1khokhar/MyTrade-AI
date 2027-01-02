@AGENTS.md

# MyTrade AI (original app)

**Stack:** Next.js 16 (read AGENTS.md), React 19, Mongoose, next-auth, Razorpay, @google/genai, react-query.
Upgraded copy: `../MyTrade-AI-Upgraded/`. Ask which one Peter means if unclear.

## Brand kit
- **Design (Peter's choice, 2027-01-02, from an Instagram staking dashboard, instagram.com/p/DHRigbvNmIW): "Teal Glow".** Near-black teal with light falling from the top left, one bright teal accent, round cards, pill buttons. The post shows the screen tilted; ours is straight. Midnight (default): background `#050b0e`, cards `#0a1317`, raised `#101c21`, border `#1a2b30`, text `#eaf4f3`, second text `#8fa5a7`, accent `#14e0cf` with dark text on it. BUY `#34d98a`, SELL `#ff5580`, WAIT `#f0b94a`, only for buy/sell/wait and up/down. Second theme Soft (`data-theme="soft"`) is the same look, a bit lighter; there is no light theme. Cards 20px, buttons fully round. `glow-edge` (lit card corners) only for key cards: market cards, AI analyst, signal result, the testing card. Floating sidebar (232px) with the user's profile on top, logo in the 66px top bar. Tokens in `app/globals.css`. Midnight Slate and all earlier looks are dropped.
- **Every page uses this look (Peter, 2027-01-02), including login, home, admin and emails.** Build pages from `components/ui/kit.tsx` (PageHeader, Stat, Section, Chip, Notice, Empty, Row, SideTag): round icon circles, pill chips and inputs, Lucide icons, no emojis in the app. Emails share `lib/email/templates/frame.ts`. Pushed live 2027-01-02. Admin pages were only checked with made-up data, no real email was sent.
- Dashboard starts with "Biggest moves": four market cards with the real hourly price line (`components/desk/market-cards.tsx`).
- Live markets page (`/markets`): watchlist, chart and AI analysis in 3 columns; on a phone the sides are drawers. Signals have three tabs: Actionable, Candidate, Expired.
- Fonts: Poppins (Inter as fallback) + JetBrains Mono (prices in tables), self-hosted in `app/fonts/`. Icons: Lucide. Logo "MYTRADE AI." in `components/brand/logo.tsx`.
- BUY/SELL/WAIT always as colour + icon + word. A candidate (dashed amber) must never look like a confirmed BUY.
- Signal page: pick pair → timeframe → Analyze button, in that order, with the result beside it on the SAME screen, no page scrolling. On a phone the picker folds away when a signal is asked for.
- Charts: lightweight-charts. UI: shadcn/radix, framer-motion. Mobile has a bottom menu.

## Product facts (don't overclaim)
- Research + paper-trade tracking with ICT/SMC multi-timeframe analysis and AI-scored confluence (Gemini). **It does not place real trades.** Login (next-auth), Razorpay payments, email, Telegram alerts.

## Rules
- Reply in simple Hindi/Hinglish.
- **Only change what Peter asks.** On 2026-12-13 a whole-app rewrite upset him and was reverted to commit d8e1429. The set-aside rewrite is in git stash "new-design-and-rule-engine 2026-12-13"; don't restore it unless asked. Small steps, then wait.
- Secrets in `.env.local` only.

## Signal engine status (2026-12-29, pushed live the same day)
- Peter asked: keep design, pages and features exactly as they are; only make them work better, on the FREE Gemini API with few requests.
- Flow: `lib/ai/rule-check.ts` (free, in code) finds a fresh 20-candle breakout on the 200 EMA side and grades the 10 factors → only then `lib/ai/model.ts` asks Gemini to review it → levels from code. Replies are cached per candle in MongoDB (`AiCache`). If Gemini is unavailable the signal still comes, with a warning.
- Replay on past prices (Yahoo, after spread, no overnight fees, no AI review), daily chart, metals/oil/crypto/indices: before 2018 359 trades, 45.7% won, +0.125R; 2018–2026 418 trades, 49.3% won, +0.175R. Forex and 1h/4h: no reliable profit. 15m/30m not tested. The old ICT/SMC checklist alone was about zero everywhere. Never promise profit.
- Trade results now assume a third closed at each target. Trades closed before this keep their old, inflated numbers.
- Gemini: new free key works locally (2026-12-29). Free models are often overloaded, so each gets 12s (32s in total), then the next one is tried, ending with `gemini-3.1-flash-lite`; if all fail, the rule-only result is shown. The trade plan is built before the AI call, so untradeable setups cost no request. Vercel key not checked.
- MongoDB: new Atlas password works locally (2026-12-29). Code went live 2026-12-29 (d653956, https://my-trade-ai.vercel.app), and the live site reaches the database after Peter updated the Vercel settings. Signals and Gemini on the live site are not tested yet.
- Pages after login tested locally 2026-12-29: all open; signal, Analysis and Learning work. Gemini was mostly overloaded, so in the app they showed the rule-only result, and saving AI replies in `AiCache` is still unconfirmed. Price feed (biquote) gets one retry. Old unsettled WIN/LOSS trades are now repaired only by the daily cron, not on dashboard visits.

## Always-a-direction update (2026-12-30, pushed live 2027-01-01)
- Peter asked: every scan should say which way, how sure, what to do and how much to trade; "no trade" only when there is really no idea; mistakes should teach the next signal.
- `lib/ai/lean.ts`: up/down score out of 100 from chart signs. Under 58 = no direction. If no confirmed breakout, the engine gives a `SUGGESTION` (small size). The scanner cron still sends confirmed setups only.
- **Score is not a win chance.** Replay over 16 markets: even at 90+ price went that way only about half the time. "Past chance" (the `confidence` field) is that measured rate, 45–58%. Never replace it with 70–80%; 15m/30m show "—" (only 60 days of data).
- Only daily BUYs outside forex made money (breakouts +0.23R, 58%); daily SELL breakouts about zero (−0.02R). Risk: 1% confirmed daily buy, 0.5% other confirmed or daily buy suggestion, 0.25% the rest.
- Learning: closed trades with `setup` set, same market + timeframe + side. Each loss in a row adds 5 to the score needed (max +15) and halves the size, until one works. Old-engine trades are ignored. After 20 more closed trades a new Learning log is written automatically (not yet seen running).
- Tested in the local app: gold 1d signal, real Gemini review, AiCache reuse, no duplicate paper trade. Learning only tested with made-up results.

## Market state + strategies (2026-12-31, pushed live 2027-01-01)
- Peter wants the system from his ChatGPT chat, built inside the existing app one step at a time, shown to him after each step. Step 1 done: `lib/ai/playbook.ts` reads the market state (trend / breakout / sideways, ADX) and finds 4 setups: trend pullback, breakout retest, range reversal, liquidity sweep.
- Order: the 20-candle breakout first, then the best-measured playbook setup, then the lean. Setups with −0.10R or worse in past testing are shown as "not used".
- Replay with the real trade plan, 16 markets: only daily breakout-retest BUY outside forex held up (+0.21R, 51% won, 1,180 trades, both halves). Forex 15m/1h: about zero or losing for all four. Numbers sit in the `PAST` table there; re-measure if a rule changes.
- Step 2 done: HOLD / PROTECT / EXIT advice on open trades (`lib/trades/advice.ts`). About 48,000 past trades: no early-exit rule beat holding to stop/targets, so EXIT is rare.
- The proven setup was only tested with a made-up chart reading; none was on a live chart that day.

## AI desk + new design (2026-12-31, pushed live 2027-01-01)
- Peter said: build it the way ChatGPT describes, design and strategy both. All old pages and features stay.
- `lib/ai/desk.ts`: 4H trend → 1H structure → 15M setup → 5M entry, ChatGPT's 4 strategies, score 25/20/25/10/10/10. BUY/SELL needs every rule and 80+; 70+ with the setup on the chart = candidate; 60+ = WAIT. No AI request. `lib/market/scan.ts` runs it on 7 major pairs + gold, kept until the next 5M candle. The 15m signal uses it too; other timeframes keep the older rules.
- **Measured on about 79 days: forex LOST (−0.09R a trade, 1,189 trades, both halves).** Gold, silver, bitcoin and oil +0.10R (599 trades), but nearly all of it in the first half. Numbers are in `lib/ai/desk-past.ts` and shown on screen; re-measure when a rule changes. Never call it proven.
- Risk rules (`lib/trades/risk.ts`, page `/risk`): 0.5% a trade, stop at −1.5% a day, 2 open trades, pause after 2 losses in a row, no second bet on the same dollar side. When a rule blocks, the signal is still shown but not opened on paper. Lot size is rounded down.
- News: free Forex Factory weekly calendar, no new trade within 30 minutes of high-impact news. The blocking was tested with made-up events only.
- New pages: `/risk`, `/performance` (real results only, old-engine trades left out), `/assistant` (Gemini explains the desk data; plain rule answer if it is down).
- Kept Biquote/Yahoo prices and MongoDB instead of ChatGPT's Twelve Data and PostgreSQL.
- Tested locally: all pages on desktop and 375px, risk save, blocking, Gemini answer in English and Hindi. Opening a paper trade from the dashboard button was only seen being refused, never succeeding.

## Free test phase (Peter's decision, 2027-01-01)
- **Everything is free for now. No payments, no paid API, only the free Gemini key.** Paid plans and a paid API come only after the results prove a profit. Leave Razorpay alone until then.
- Payments are off with one switch, `lib/payment/enabled.ts` (`NEXT_PUBLIC_PAYMENTS_ENABLED`); the old plans page is kept in `components/pricing/paid-plans.tsx`.
- **The profit test:** `lib/trades/forward-test.ts` takes every confirmed signal on paper by itself (15m desk rules on 11 markets, daily breakouts outside forex), with no risk limits and no Gemini requests. Results are on `/performance`; "In profit" or "Losing" appears only after 100 closed trades and when the whole 95% range is on one side of zero. Its trades belong to a made-up system user, not to Peter.
- It runs while someone has the app open, and every 15 minutes through `.github/workflows/scan-markets.yml`. That needs the file on GitHub's main branch and a repository secret `CRON_SECRET` (same value as in Vercel), which Peter must add himself.
- Daily limits per user, to save the free Gemini quota: 60 signals, 30 analyses, 5 learning runs.

## Fixes of 2027-01-01 (pushed live the same day)
- Login and reset: the new password needs the code again (5 tries, 10 minutes), codes are no longer logged, login locks for 15 minutes after 8 wrong tries, Google accounts are saved as active. Tested with a temporary user.
- Telegram: only calls with Telegram's secret are accepted, and the connect link is signed and lasts one hour. The live server registers the secret with Telegram when someone opens the Telegram part of the profile. **Not tested with the real bot;** until that registration happens, the bot will not answer after going live.
- Scanner uses the desk rules; strategies that lost in past testing (all but one on forex) are marked "Practice only" and never sent as alerts. Closed paper trades now go to Telegram too. Neither was seen sending yet.
- No signal or analysis on a closed market. Learning ignores old-engine trades and old lessons.
- Added: privacy and terms pages (**drafts, Peter must read them**), own 404 and error pages, installable on a phone, real Admin > Settings (support email and links shown in the footer; empty now). False claims on the home page and in emails removed.
- `npm audit`: 0 problems. Unused `react-email` packages were removed.
- Admin pages were recoloured but not looked at, because the test login is not an admin. Real emails, the GitHub schedule and a confirmed forward-test signal are also untested (markets were closed on the holiday).

### Payments: fix before turning them on
- `payment/verify` trusts `planId` from the browser; `payment/webhook` accepts an empty secret (RAZORPAY_WEBHOOK_SECRET is not in .env.local); renewing early loses the days left; an expired plan never goes back to free; no feature differs between Free and Pro; a refund page is needed.
