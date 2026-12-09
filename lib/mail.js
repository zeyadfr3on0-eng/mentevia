// إرسال تقرير الفحص للأخصائي. يجرّب Resend أولًا، وإن فشل (أو لم يُضبط) يجرّب SMTP (مثل Gmail).
// يكفي واحد منهما. كل الأسرار تُضاف في Environment Variables فقط.
import nodemailer from 'nodemailer';
const env = k => (process.env[k] || '').trim();
const okMail = s => /\S+@\S+\.\S+/.test(s);

export const recipients = () => env('PSYCHOLOGIST_EMAIL').split(/[,;\s]+/).filter(okMail);
export const mailStatus = () => ({ resend: !!env('RESEND_API_KEY'), smtp: !!(env('SMTP_USER') && env('SMTP_PASS')), recipients: recipients().length });

async function viaResend({ to, subject, html, replyTo }) {
  const send = async () => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
    try {
      return await fetch('https://api.resend.com/emails', {
        method: 'POST', signal: c.signal,
        headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: env('MAIL_FROM') || 'onboarding@resend.dev', to, reply_to: replyTo, subject, html })
      });
    } finally { clearTimeout(t); }
  };
  let r = await send();
  if (r.status === 429 || r.status >= 500) { await new Promise(s => setTimeout(s, 1500)); r = await send(); }
  if (!r.ok) throw new Error(`resend ${r.status} ${(await r.text()).slice(0, 200)}`);
}

async function viaSmtp({ to, subject, html, replyTo }) {
  const port = +env('SMTP_PORT') || 465;
  const tr = nodemailer.createTransport({
    host: env('SMTP_HOST') || 'smtp.gmail.com', port, secure: port === 465,
    auth: { user: env('SMTP_USER'), pass: env('SMTP_PASS').replace(/\s/g, '') },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000
  });
  await tr.sendMail({ from: `Mentevia <${env('SMTP_USER')}>`, to, replyTo, subject, html });
}

/** → { ok, via, errors } ولا يرمي أخطاء أبدًا */
export async function sendReport({ subject, html, replyTo }) {
  const to = recipients(), errors = [];
  if (!to.length) { console.error('[mail] PSYCHOLOGIST_EMAIL missing or invalid'); return { ok: false, errors: ['PSYCHOLOGIST_EMAIL missing'] }; }
  if (env('RESEND_API_KEY')) {
    try { await viaResend({ to, subject, html, replyTo }); return { ok: true, via: 'resend', errors }; }
    catch (e) { errors.push(e.name === 'AbortError' ? 'resend timeout' : e.message); }
  }
  if (env('SMTP_USER') && env('SMTP_PASS')) {
    try { await viaSmtp({ to, subject, html, replyTo }); return { ok: true, via: 'smtp', errors }; }
    catch (e) { errors.push('smtp ' + e.message.slice(0, 200)); }
  }
  if (!env('RESEND_API_KEY') && !(env('SMTP_USER') && env('SMTP_PASS'))) errors.push('no mail provider configured');
  console.error('[mail] failed:', errors.join(' | '));
  return { ok: false, errors };
}
