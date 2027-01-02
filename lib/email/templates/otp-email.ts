import { codeEmail } from './frame';

export function generateOTPEmailHTML(p: { name: string; otp: string; expiresInMinutes: number }): string {
  return codeEmail({
    ...p,
    title: 'Verify your email',
    intro: 'welcome to MyTrade AI! Please use the code below to confirm your email address.',
    codeLabel: 'Verification code',
    note: "If you didn't create a MyTrade AI account, you can safely ignore this email.",
  });
}
