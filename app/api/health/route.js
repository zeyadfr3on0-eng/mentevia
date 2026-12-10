import { NextResponse } from 'next/server';
import { mailStatus } from '../../../lib/mail';
import { limited, ip } from '../../../lib/limit';
export const dynamic = 'force-dynamic';

// افتح /api/health لمعرفة هل إعدادات إرسال التقارير مضبوطة (لا يكشف أي مفتاح).
export async function GET(req) {
  if (limited('health:' + ip(req), 10, 600e3)) return NextResponse.json({ error: 'محاولات كثيرة' }, { status: 429 });
  return NextResponse.json({ mail: mailStatus() });
}
