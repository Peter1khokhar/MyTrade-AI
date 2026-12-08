// ═══════════════════════════════════════════════════════════
// 📧 Brevo Email (HTTP API — xkeysib- key)
// ═══════════════════════════════════════════════════════════

type SendResult =
  | { error: null; data: { id: string } }
  | { error: { message: string; code?: string }; data: null };

interface BrevoErrorBody {
  code?: string;
  message?: string;
}

/** Turn Brevo's raw error into something an operator can act on. */
function describeBrevoError(status: number, body: BrevoErrorBody): string {
  const msg = body.message || '';
  if (status === 401 && /unrecognised IP/i.test(msg)) {
    return (
      'Brevo blocked this server\'s IP address. In Brevo go to Security → ' +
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

export const resend = {
  emails: {
    send: async (options: {
      from: string;
      to: string;
      subject: string;
      html: string;
    }): Promise<SendResult> => {
      try {
        const apiKey = process.env.BREVO_API_KEY;

        if (!apiKey) {
          console.error('❌ BREVO_API_KEY not set');
          return { error: { message: 'BREVO_API_KEY not set' }, data: null };
        }

        if (!apiKey.startsWith('xkeysib-')) {
          console.error('❌ Invalid key type. Expected xkeysib- API key');
          return {
            error: { message: 'Invalid API key. Use xkeysib- API key, not xsmtpsib- SMTP key' },
            data: null,
          };
        }

        // Parse "Name <email>" format
        const fromMatch = options.from.match(/^(.+?)\s*<(.+?)>$/);
        const fromName = fromMatch ? fromMatch[1].trim() : 'MyTrade AI';
        const fromEmail = fromMatch ? fromMatch[2].trim() : options.from;

        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            sender: { name: fromName, email: fromEmail },
            to: [{ email: options.to }],
            subject: options.subject,
            htmlContent: options.html,
          }),
          signal: AbortSignal.timeout(15_000),
        });

        const data = (await response.json().catch(() => ({}))) as BrevoErrorBody & {
          messageId?: string;
        };

        if (!response.ok) {
          const message = describeBrevoError(response.status, data);
          console.error(`❌ Brevo API error (${response.status}): ${message}`);
          return { error: { message, code: data.code }, data: null };
        }

        console.log(`✅ Email sent to ${options.to}: ${data.messageId || 'OK'}`);

        return {
          error: null,
          data: { id: data.messageId || `brevo-${Date.now()}` },
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('❌ Email send failed:', message);
        return { error: { message }, data: null };
      }
    },
  },
};

export const EMAIL_FROM =
  process.env.EMAIL_FROM || 'MyTrade AI <peterkhokhar51@gmail.com>';

/** Shown to end users when the email provider fails — details stay in server logs. */
export const EMAIL_FAILED_USER_MESSAGE =
  "We couldn't send the verification email right now. Please try “Resend code” in a minute.";
