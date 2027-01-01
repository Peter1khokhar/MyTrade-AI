/**
 * Payments are off while the app is being tested for free (Peter, 2027-01-01).
 * Before turning them on, fix the open points under "Payments" in CLAUDE.md.
 */
export const PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === 'true';
export const PAYMENTS_OFF = 'Payments are switched off while the app is free to test.';
