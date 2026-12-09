import { NextResponse } from 'next/server';
import { B, D, OPT, text, score as calc } from '../../../lib/engine';
import { ask } from '../../../lib/ai';
import { sendReport } from '../../../lib/mail';
import { limited, ip } from '../../../lib/limit';
export const runtime = 'nodejs';
export const maxDuration = 60;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mail = s => /\S+@\S+\.\S+/.test(s || '');

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const { name, email, phone, age, group, guardian, answers, note } = b || {};
  const okA = Array.isArray(answers) && answers.length >= 5 && answers.length <= 30 && answers.every(x => x && B[String(x.id).slice(0, -1)]?.[+String(x.id).slice(-1)] !== undefined && [0, 1, 2, 3].includes(x.v));
  if (!name || !mail(email) || !/^\+?[0-9\s-]{8,16}$/.test(phone || '') || !okA || !(age >= 12 && age < 100) || (age < 18 && !mail(guardian)))
    return NextResponse.json({ error: 'بيانات ناقصة أو غير صحيحة، راجعها وحاول مرة أخرى.' }, { status: 400 });
  // الحدّ يُحسب فقط على الطلبات الصحيحة (كان يُحسب على كل طلب فيتعطّل الفحص أثناء التجربة)
  if (limited('submit:' + ip(req), 20, 3600e3)) return NextResponse.json({ error: 'محاولات كثيرة، حاول لاحقًا.' }, { status: 429 });

  const { pct, level, label, message, dom, harm: selfHarm } = calc(answers);
  const profile = Object.entries(dom).map(([k, v]) => `${D[k]}: ${Math.round(v * 100)}%`).join('، ');

  // ملخص الذكاء الاصطناعي: اختياري وبوقت محدود، فلا يمنع وصول التقرير أبدًا
  let ai = '';
  try {
    const aiRes = await ask({
      system: 'أنت مساعد يكتب ملخصًا مهنيًا موجزًا بالعربية لأخصائي نفسي بناءً على نتائج فحص مبدئي (MSI-BPD). لا تشخّص ولا تجزم. لخّص المؤشرات الإيجابية، وحلّل الملاحظة الحرة إن وُجدت، ونبّه إلى أي مؤشر خطر، واقترح نقاطًا للمتابعة السريرية.',
      messages: [{ role: 'user', content: `العمر: ${age} (${group === 'teen' ? 'مراهق' : 'بالغ'})\nالمؤشر العام: ${pct}%\nالمجالات: ${profile}\nمؤشر إيذاء النفس: ${selfHarm ? 'نعم' : 'لا'}\nملاحظة المستخدم: ${String(note || '').slice(0, 2000) || 'لا توجد'}` }],
      max: 1500, budget: 18000
    });
    ai = aiRes.text || '';
  } catch (e) { console.error('[submit] ai', e.message); }

  const rows = answers.map(a => `<tr><td style="padding:6px 10px;border:1px solid #ddd">${esc(text(a.id))}</td><td style="padding:6px 10px;border:1px solid #ddd;white-space:nowrap">${esc(OPT[a.v])}</td></tr>`).join('');
  const html = `<div dir="rtl" style="font-family:Tahoma,Arial;line-height:1.8">
    <h2>تقرير فحص جديد${selfHarm ? ' ⚠️ مؤشر خطر' : ''}</h2>
    <p><b>الاسم:</b> ${esc(name)}<br><b>البريد:</b> ${esc(email)}<br><b>الهاتف:</b> ${esc(phone)}<br><b>العمر:</b> ${esc(age)}${guardian ? `<br><b>ولي الأمر:</b> ${esc(guardian)}` : ''}</p>
    <p><b>المؤشر العام:</b> ${pct}% (${label})</p>
    <p><b>المجالات:</b> ${esc(profile)}</p>
    <p><b>ملاحظة المستخدم:</b> ${esc(note || 'لا توجد')}</p>
    <h3>ملخص الذكاء الاصطناعي</h3><p>${esc(ai || 'غير متاح').replace(/\n/g, '<br>')}</p>
    <h3>الإجابات التفصيلية</h3><table style="border-collapse:collapse;font-size:14px">${rows}</table>
    <hr><small>فحص مبدئي وليس تشخيصًا.</small></div>`;

  const m = await sendReport({ subject: `فحص جديد: ${name} (${pct}%)${selfHarm ? ' - مؤشر خطر' : ''}`, html, replyTo: email });
  return NextResponse.json({ pct, level, label, message, emailed: m.ok, dom });
}
