import { codeEmail } from './frame';

export function generatePasswordResetEmailHTML(p: { name: string; otp: string; expiresInMinutes: number }): string {
  return codeEmail({
    ...p,
    title: 'Reset your password',
    intro: 'we received a request to reset your password. Use the code below to continue.',
    codeLabel: 'Reset code',
    note: "If you didn't request a password reset, please ignore this email. Your password will remain unchanged.",
  });
}
