import { NextResponse } from 'next/server';
import { ask, configured } from '../../../lib/ai';
import { limited, ip } from '../../../lib/limit';
import { atRisk, CRISIS_REPLY } from '../../../lib/safety';
export const maxDuration = 30;

const SYS = 'أنت "مينتيفيا"، رفيق حوار دافئ وهادئ على موقع للفحص النفسي المبدئي. تحدّث بعربية بسيطة ودافئة، وبنفس لهجة المستخدم (لو كتب بالعامية المصرية رد بالمصري). استمع بتعاطف، وردّ بجمل قصيرة (من 2 إلى 5 جمل)، واسأل سؤالًا واحدًا على الأكثر. لا تشخّص ولا تصف أدوية أو جرعات. شجّع على التحدث مع أخصائي نفسي عند الحاجة. إذا ظهر أي ذكر لإيذاء النفس أو الانتحار فاهتم به أولًا بلطف، واطلب منه التواصل فورًا مع شخص يثق به، وأعطه الخط الساخن للصحة النفسية في مصر 08008880700 والإسعاف 123. لا تتظاهر بأنك إنسان، وإن سُئلت فأنت مساعد ذكي.';

export async function POST(req) {
  if (limited('chat:' + ip(req), 30, 600e3)) return NextResponse.json({ error: 'رسائل كثيرة، انتظر قليلًا ثم أكمل.' }, { status: 429 });
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const m = (Array.isArray(b?.messages) ? b.messages : [])
    .filter(x => x && typeof x.text === 'string' && x.text.trim() && ['user', 'model'].includes(x.role))
    .slice(-12).map(x => ({ role: x.role === 'user' ? 'user' : 'assistant', content: x.text.slice(0, 1000) }));
  while (m.length && m[0].role !== 'user') m.shift();
  if (!m.length || m[m.length - 1].role !== 'user') return NextResponse.json({ error: 'رسالة غير صالحة' }, { status: 400 });

  const crisis = m.some(x => x.role === 'user' && atRisk(x.content));
  if (!configured().length) {
    return NextResponse.json(crisis ? { reply: CRISIS_REPLY, crisis: true } : { error: 'المساعد غير مفعّل بعد.' }, { status: crisis ? 200 : 503 });
  }
  const { text } = await ask({ system: SYS, messages: m, max: 800, budget: 25000 });
  if (!text) {
    // حتى لو تعطّل الذكاء الاصطناعي، رسالة الأمان تصل دائمًا
    return NextResponse.json(crisis ? { reply: CRISIS_REPLY, crisis: true } : { error: 'تعذّر الرد الآن، حاول بعد قليل.' }, { status: crisis ? 200 : 503 });
  }
  return NextResponse.json({ reply: text, crisis });
}
