import { NextResponse } from 'next/server';
import { B, D, INFO, OPT, CORE, EXTRA, dom, text, valid, score as calc } from '../../../lib/engine';
import { sendReport } from '../../../lib/mail';
import { limited, ip } from '../../../lib/limit';
export const runtime = 'nodejs';
export const maxDuration = 30;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mail = s => /\S+@\S+\.\S+/.test(s || '');
const td = 'padding:6px 10px;border:1px solid #ddd';

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const { name, email, phone, age, group, guardian, answers, note } = b || {};
  const ids = Array.isArray(answers) ? answers.map(x => x && x.id) : [];
  const okA = Array.isArray(answers) && answers.length >= 15 && answers.length <= 100 && new Set(ids).size === ids.length
    && answers.every(x => x && valid(x.id) && [-1, 0, 1, 2, 3].includes(x.v));
  if (!name || !mail(email) || !/^\+?[0-9\s-]{8,16}$/.test(phone || '') || !okA || !(age >= 12 && age < 100) || (age < 18 && !mail(guardian)))
    return NextResponse.json({ error: 'بيانات ناقصة أو غير صحيحة، راجعها وحاول مرة أخرى.' }, { status: 400 });
  if (limited('submit:' + ip(req), 20, 3600e3)) return NextResponse.json({ error: 'محاولات كثيرة، حاول لاحقًا.' }, { status: 429 });

  const { pct, level, label, message, dom: dm, harm: selfHarm, elev } = calc(answers);
  const pc = d => dm[d] === undefined ? '—' : Math.round(dm[d] * 100) + '%';
  const high = [...CORE.flat(), ...EXTRA].filter(d => (dm[d] || 0) >= .5).map(d => D[d]);

  const domRows = [...CORE.flat(), ...EXTRA].filter(d => dm[d] !== undefined)
    .map(d => `<tr><td style="${td}">${esc(D[d])}</td><td style="${td}">${pc(d)}</td><td style="${td}">${answers.filter(a => dom(a.id) === d).length}</td></tr>`).join('');
  const rows = answers.map(a => `<tr><td style="${td}">${esc(D[dom(a.id)])}</td><td style="${td}">${esc(text(a.id))}</td><td style="${td};white-space:nowrap">${a.v < 0 ? 'تخطّى السؤال' : esc(OPT[a.v])}</td></tr>`).join('');

  const html = `<div dir="rtl" style="font-family:Tahoma,Arial;line-height:1.8">
    <h2>تقرير فحص جديد${selfHarm ? ' ⚠️ مؤشر خطر' : ''}</h2>
    <p><b>الاسم:</b> ${esc(name)}<br><b>البريد:</b> ${esc(email)}<br><b>الهاتف:</b> ${esc(phone)}<br><b>العمر:</b> ${esc(age)}${guardian ? `<br><b>ولي الأمر:</b> ${esc(guardian)}` : ''}</p>
    <p><b>المؤشر العام:</b> ${pct}% (${label})<br><b>معايير DSM-5 الأساسية المرتفعة:</b> ${elev} من 9 (للاسترشاد فقط، والتشخيص يتطلب تقييمًا سريريًا)</p>
    <p><b>المجالات المرتفعة (50% فأكثر):</b> ${esc(high.join('، ') || 'لا يوجد')}</p>
    ${selfHarm ? '<p style="color:#b00020"><b>تنبيه:</b> أجاب المستخدم بإيجاب على عبارة أو أكثر من مجال إيذاء النفس. يُنصح بالتواصل العاجل.</p>' : ''}
    <p><b>ملاحظة المستخدم:</b> ${esc(note || 'لا توجد').replace(/\n/g, '<br>')}</p>
    <h3>ملخص المجالات</h3><table style="border-collapse:collapse;font-size:14px"><tr><th style="${td}">المجال</th><th style="${td}">الدرجة</th><th style="${td}">عدد الأسئلة</th></tr>${domRows}</table>
    <h3>الإجابات التفصيلية</h3><table style="border-collapse:collapse;font-size:14px">${rows}</table>
    <hr><small>فحص مبدئي آلي بدون ذكاء اصطناعي، وليس تشخيصًا.</small></div>`;

  const m = await sendReport({ subject: `فحص جديد: ${name} (${pct}%)${selfHarm ? ' - مؤشر خطر' : ''}`, html, replyTo: email });
  return NextResponse.json({ pct, level, label, message, emailed: m.ok, dom: dm, harm: selfHarm });
}
