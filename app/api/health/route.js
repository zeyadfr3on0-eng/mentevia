import { NextResponse } from 'next/server';
import { ask, configured } from '../../../lib/ai';
import { mailStatus } from '../../../lib/mail';
import { limited, ip } from '../../../lib/limit';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// افتح /api/health لمعرفة أي مزوّدات مفعّلة، و /api/health?test=1 لتجربة رد حقيقي (لا يكشف أي مفتاح).
export async function GET(req) {
  if (limited('health:' + ip(req), 10, 600e3)) return NextResponse.json({ error: 'محاولات كثيرة' }, { status: 429 });
  const providers = configured();
  const out = { providers, mail: mailStatus() };
  if (new URL(req.url).searchParams.get('test') === '1' && providers.length) {
    const r = await ask({ system: 'Reply with one short word.', messages: [{ role: 'user', content: 'hi' }], max: 20, budget: 25000 });
    out.test = r.text ? { ok: true, via: r.provider } : { ok: false, errors: (r.errors || []).map(e => e.slice(0, 120)) };
  }
  return NextResponse.json(out);
}
