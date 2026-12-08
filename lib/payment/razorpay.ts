import Razorpay from 'razorpay';
import crypto from 'crypto';

// ═══════════════════════════════════════════════════════════
// 💰 Razorpay Client (Lazy Initialization)
// ═══════════════════════════════════════════════════════════

let razorpayClient: Razorpay | null = null;

/** Error with a message that is safe and useful to show in the UI. */
export class PaymentConfigError extends Error {
  status: number;
  /** Safe to show to customers; `message` holds the operator detail for logs. */
  userMessage: string;
  constructor(message: string, status = 503, userMessage?: string) {
    super(message);
    this.name = 'PaymentConfigError';
    this.status = status;
    this.userMessage =
      userMessage ?? 'Payments are temporarily unavailable. Please try again later or contact support.';
  }
}

function getRazorpayClient(): Razorpay {
  if (!razorpayClient) {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (!keyId || !keySecret) {
      throw new PaymentConfigError(
        'Payments are not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing).'
      );
    }

    razorpayClient = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }

  return razorpayClient;
}

/**
 * The Razorpay SDK rejects with a plain object
 * `{ statusCode, error: { code, description } }`, not an Error —
 * normalise it so callers can show the real reason.
 */
export function toPaymentError(err: unknown): PaymentConfigError {
  if (err instanceof PaymentConfigError) return err;
  const e = err as { statusCode?: number; error?: { description?: string } };
  if (e?.statusCode === 401) {
    return new PaymentConfigError(
      'Razorpay rejected the API keys (authentication failed). Check that RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are a matching pair from the same mode.'
    );
  }
  const description = e?.error?.description;
  if (description) return new PaymentConfigError(`Razorpay: ${description}`, 502, `Payment could not be started: ${description}`);
  return new PaymentConfigError(err instanceof Error ? err.message : 'Could not create the payment order', 500);
}

// ═══════════════════════════════════════════════════════════
// 📋 Plan Configuration
// ═══════════════════════════════════════════════════════════

export const PLANS = {
  weekly: {
    id: 'weekly',
    name: 'Weekly Pro',
    amount: 140,
    durationDays: 7,
    description: '7 days of unlimited signals',
  },
  monthly: {
    id: 'monthly',
    name: 'Monthly Pro',
    amount: 499,
    durationDays: 30,
    description: '30 days of unlimited signals',
  },
  free_trial: {
    id: 'free_trial',
    name: 'Free Trial',
    amount: 0,
    durationDays: 2,
    description: '2 days free trial',
  },
} as const;

export type PlanId = keyof typeof PLANS;

// ═══════════════════════════════════════════════════════════
// 🎯 Create Razorpay Order
// ═══════════════════════════════════════════════════════════

export async function createRazorpayOrder({
  amount,
  currency = 'INR',
  receipt,
  notes,
}: {
  amount: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}) {
  try {
    const client = getRazorpayClient();
    const order = await client.orders.create({
      amount: Math.round(amount * 100),
      currency,
      receipt,
      notes: notes || {},
    });

    return order;
  } catch (error) {
    const err = toPaymentError(error);
    console.error('❌ Razorpay order creation failed:', err.message);
    throw err;
  }
}

// ═══════════════════════════════════════════════════════════
// 🔐 Verify Payment Signature
// ═══════════════════════════════════════════════════════════

export function verifyPaymentSignature({
  orderId,
  paymentId,
  signature,
}: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  try {
    const body = orderId + '|' + paymentId;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET?.trim() || '')
      .update(body.toString())
      .digest('hex');

    return expectedSignature === signature;
  } catch (error) {
    console.error('❌ Signature verification failed:', error);
    return false;
  }
}

// ═══════════════════════════════════════════════════════════
// 📅 Calculate Expiry Date
// ═══════════════════════════════════════════════════════════

export function calculateExpiry(durationDays: number, from?: Date): Date {
  const start = from || new Date();
  const expiry = new Date(start);
  expiry.setDate(expiry.getDate() + durationDays);
  return expiry;
}