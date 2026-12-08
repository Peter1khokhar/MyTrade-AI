import nodemailer, { type Transporter } from 'nodemailer';

// ═══════════════════════════════════════════════════════════
// 📧 Email sending
//
// Providers, tried in order — the first one that is configured and succeeds wins:
//   1. SMTP (free — e.g. Gmail with an App Password, ~500 mails/day)
//        SMTP_USER, SMTP_PASS   (required)
//        SMTP_HOST, SMTP_PORT   (optional, default smtp.gmail.com:465)
//   2. Brevo HTTP API          BREVO_API_KEY (xkeysib-…)
//
// The export keeps the old `resend.emails.send` shape so callers don't change.
// ═══════════════════════════════════════════════════════════

type SendOptions = { from: string; to: string; subject: string; html: string };

type SendResult =
  | { error: null; data: { id: string } }
  | { error: { message: string; code?: string }; data: null };

function parseFrom(from: string): { name: string; email: string } {
  const m = from.match(/^(.+?)\s*<(.+?)>$/);
  return m ? { name: m[1].trim(), email: m[2].trim() } : { name: 'MyTrade AI', email: from.trim() };
}

/** Strip tags for the plain-text part — improves deliverability. */
function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ─── SMTP (Gmail etc.) ─────────────────────────────────────

let smtpTransport: Transporter | null = null;

function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
}

function getSmtpTransport(): Transporter {
  if (!smtpTransport) {
    const port = Number(process.env.SMTP_PORT || 465);
    smtpTransport = nodemailer.createTransport({
      host: process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER!.trim(),
        // Google shows App Passwords as "abcd efgh ijkl mnop" — spaces are not part of it.
        pass: process.env.SMTP_PASS!.replace(/\s+/g, ''),
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return smtpTransport;
}

function describeSmtpError(err: unknown): string {
  const e = err as { code?: string; responseCode?: number; message?: string };
  if (e?.code === 'EAUTH' || e?.responseCode === 535) {
    return 'SMTP login failed. For Gmail, SMTP_PASS must be a 16-character App Password (Google Account → Security → App passwords), not your normal password.';
  }
  if (e?.responseCode === 550 || e?.responseCode === 554) {
    return `SMTP server refused the message (daily sending limit reached or recipient rejected): ${e.message}`;
  }
  if (e?.code === 'ETIMEDOUT' || e?.code === 'ECONNECTION' || e?.code === 'ESOCKET') {
    return `Could not reach the SMTP server (${e.code}).`;
  }
  return e?.message || 'SMTP send failed';
}

async function sendViaSmtp(options: SendOptions): Promise<SendResult> {
  const user = process.env.SMTP_USER!.trim();
  const { name, email } = parseFrom(options.from);
  // Gmail rewrites/rejects a From address that isn't the logged-in account,
  // so fall back to the SMTP user while keeping the display name.
  const fromEmail = email.toLowerCase() === user.toLowerCase() ? email : user;

  try {
    const info = await getSmtpTransport().sendMail({
      from: { name, address: fromEmail },
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: htmlToText(options.html),
    });
    return { error: null, data: { id: info.messageId } };
  } catch (err) {
    return { error: { message: describeSmtpError(err), code: 'smtp' }, data: null };
  }
}

// ─── Brevo ─────────────────────────────────────────────────

interface BrevoErrorBody {
  code?: string;
  message?: string;
}

function describeBrevoError(status: number, body: BrevoErrorBody): string {
  const msg = body.message || '';
  if (status === 401 && /unrecognised IP/i.test(msg)) {
    return (
      "Brevo blocked this server's IP address. In Brevo go to Security → " +
      'Authorised IPs and deactivate IP blocking (needed for hosted apps, whose IPs change).'
    );
  }
  if (status === 401) return 'Brevo rejected the API key (BREVO_API_KEY is invalid or revoked).';
  if (status === 400 && /sender/i.test(msg)) {
    return `Brevo rejected the sender address in EMAIL_FROM — verify it under Senders & IP. (${msg})`;
  }
  if (status === 402) return 'Brevo account has no email credits left.';
  if (status === 403) return `Brevo account is not allowed to send (${msg || 'account not activated'}).`;
  return msg || `Brevo API error (HTTP ${status})`;
}

function brevoConfigured(): boolean {
  return Boolean(process.env.BREVO_API_KEY?.trim());
}

async function sendViaBrevo(options: SendOptions): Promise<SendResult> {
  const apiKey = process.env.BREVO_API_KEY!.trim();
  if (!apiKey.startsWith('xkeysib-')) {
    return {
      error: { message: 'Invalid Brevo key. Use an xkeysib- API key, not an xsmtpsib- SMTP key' },
      data: null,
    };
  }

  try {
    const sender = parseFrom(options.from);
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender,
        to: [{ email: options.to }],
        subject: options.subject,
        htmlContent: options.html,
      }),
      signal: AbortSignal.timeout(15_000),
    });

    const data = (await response.json().catch(() => ({}))) as BrevoErrorBody & { messageId?: string };
    if (!response.ok) {
      return { error: { message: describeBrevoError(response.status, data), code: data.code }, data: null };
    }
    return { error: null, data: { id: data.messageId || `brevo-${Date.now()}` } };
  } catch (err) {
    return { error: { message: err instanceof Error ? err.message : String(err) }, data: null };
  }
}

// ─── Public API ────────────────────────────────────────────

const PROVIDERS: { name: string; configured: () => boolean; send: (o: SendOptions) => Promise<SendResult> }[] = [
  { name: 'SMTP', configured: smtpConfigured, send: sendViaSmtp },
  { name: 'Brevo', configured: brevoConfigured, send: sendViaBrevo },
];

export const resend = {
  emails: {
    send: async (options: SendOptions): Promise<SendResult> => {
      const available = PROVIDERS.filter((p) => p.configured());
      if (available.length === 0) {
        const message = 'No email provider configured. Set SMTP_USER + SMTP_PASS (free Gmail) or BREVO_API_KEY.';
        console.error(`❌ ${message}`);
        return { error: { message }, data: null };
      }

      const failures: string[] = [];
      for (const provider of available) {
        const result = await provider.send(options);
        if (!result.error) {
          console.log(`✅ Email sent to ${options.to} via ${provider.name}: ${result.data.id}`);
          return result;
        }
        console.error(`❌ ${provider.name} failed for ${options.to}: ${result.error.message}`);
        failures.push(`${provider.name}: ${result.error.message}`);
      }
      return { error: { message: failures.join(' | ') }, data: null };
    },
  },
};

export const EMAIL_FROM =
  process.env.EMAIL_FROM || 'MyTrade AI <peterkhokhar51@gmail.com>';

/** Shown to end users when every provider fails — details stay in server logs. */
export const EMAIL_FAILED_USER_MESSAGE =
  "We couldn't send the verification email right now. Please try “Resend code” in a minute.";
