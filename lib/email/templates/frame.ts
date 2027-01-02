/** The shared look of the app's emails. Inline styles only, because mail apps ignore most other CSS. */
export function codeEmail(p: { title: string; name: string; intro: string; codeLabel: string; otp: string; expiresInMinutes: number; note: string }): string {
  const name = p.name.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <title>${p.title}</title>
</head>
<body style="margin:0;padding:0;background-color:#050b0e;font-family:Poppins,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#050b0e" style="background-color:#050b0e;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0a1317" style="max-width:520px;background-color:#0a1317;border:1px solid #1a2b30;border-radius:20px;">
          <tr>
            <td style="padding:28px 32px 0;color:#eaf4f3;font-size:18px;font-weight:700;">MYTRADE <span style="color:#14e0cf;">AI.</span></td>
          </tr>
          <tr>
            <td style="padding:28px 32px 32px;">
              <h1 style="margin:0 0 12px;color:#eaf4f3;font-size:24px;line-height:1.3;font-weight:600;">${p.title}</h1>
              <p style="margin:0 0 24px;color:#8fa5a7;font-size:15px;line-height:1.6;">Hi ${name}, ${p.intro}</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#101c21" style="background-color:#101c21;border:1px solid #14e0cf;border-radius:16px;">
                <tr>
                  <td align="center" style="padding:22px 12px;">
                    <p style="margin:0 0 10px;color:#8fa5a7;font-size:13px;">${p.codeLabel}</p>
                    <p style="margin:0;color:#14e0cf;font-family:'Courier New',monospace;font-size:36px;font-weight:700;letter-spacing:8px;line-height:1.1;">${p.otp}</p>
                  </td>
                </tr>
              </table>
              <p style="margin:20px 0 0;color:#f0b94a;font-size:14px;">This code expires in ${p.expiresInMinutes} minute${p.expiresInMinutes > 1 ? 's' : ''}.</p>
              <p style="margin:16px 0 0;color:#8fa5a7;font-size:14px;line-height:1.6;">${p.note}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;border-top:1px solid #1a2b30;color:#8fa5a7;font-size:12px;line-height:1.6;">
              © ${new Date().getFullYear()} MyTrade AI. Not financial advice.<br>This is an automated message, please do not reply.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
