# Mentevia — مينتيفيا

فحص نفسي مبدئي هادئ. بدون قاعدة بيانات: النتيجة تُحسب وتُرسل للأخصائي بالإيميل. الشات والملخص بالذكاء الاصطناعي عبر مزوّدين مجانيين بديلين لبعض.

## النشر على Vercel (5 دقائق)
1. ارفع المجلد على GitHub، ثم في vercel.com: **Add New > Project > Import**.
2. قبل Deploy أضف Environment Variables (الأسماء في `.env.example`):
   - `COARENA_API_KEY` ← المفتاح الكامل (الموديل الافتراضي `claude-fable-5`). هو المزوّد الأول للشات وملخص التقرير.
   - اختياري كاحتياطي تلقائي لو تعطّل: `GROQ_API_KEY` (مجاني من console.groq.com/keys) أو Cerebras أو OpenRouter أو Gemini.
   - `PSYCHOLOGIST_EMAIL` + إما `RESEND_API_KEY` أو (`SMTP_USER` و`SMTP_PASS`) لإرسال التقارير.
3. Deploy. بعد أي تعديل على المتغيرات اعمل **Redeploy** (المتغيرات لا تُطبَّق على نشرات قديمة).

## لو الشات مش شغال
افتح `https://موقعك/api/health?test=1`:
- `providers: []` ← لا يوجد مفتاح مضاف (أو لم تعمل Redeploy).
- `test.ok: false` ← يعرض سبب فشل كل مزوّد (مفتاح غلط، حدّ الاستخدام، موديل اتقفل). غيّر `*_MODEL` أو أضف مزوّدًا آخر.
- `test.via` ← يعرض أي مزوّد ردّ فعلًا (المفترض `coarena/claude-fable-5`).
- الأخطاء الكاملة تظهر أيضًا في Vercel ← Project ← Logs (ابحث عن `[ai]`).

## لو التقارير مش بتوصل
افتح `https://موقعك/api/health`: لازم `mail.recipients` ≥ 1 و (`mail.resend` أو `mail.smtp`) = true. وإلا أضف المتغيرات ثم Redeploy.
أسباب الفشل الشائعة (تظهر في Vercel ← Logs ← `[mail]`):
- `resend 403` ← الدومين غير موثّق: Resend يرسل فقط لإيميل حسابك. الحل: وثّق دومينًا، أو استخدم Gmail عبر `SMTP_USER` و`SMTP_PASS`.
- `smtp ... Invalid login` ← استخدم App Password وليس كلمة سر Gmail العادية.

## ملاحظات مهمة
- **GitHub Pages لا يصلح**: المشروع يحتاج سيرفر لإخفاء المفاتيح. GitHub للكود وVercel للتشغيل.
- مع `MAIL_FROM=onboarding@resend.dev` يرسل Resend فقط إلى الإيميل المسجّل به حسابك. لإرسال لأي إيميل آخر وثّق دومينًا في Resend وغيّر `MAIL_FROM`.
- بدون قاعدة بيانات التقارير لا تُحفظ إلا في إيميل الأخصائي. لو لم تضبط Resend فلن يصل شيء.
- الحدّ من الطلبات (`lib/limit.js`) يعمل في ذاكرة كل نسخة سيرفر، فهو حماية خفيفة وليس مطلقة.
- الخطوط والأيقونات داخل المشروع نفسه (`public/`)، فلا يعتمد الموقع على Google Fonts.
- تجربة محلية: `npm install` ثم `npm run dev` مع ملف `.env.local`.

## الهوية
ملفات الشعار في `public/brand/` ودليل الهوية الكامل مرفق بالتسليم (PDF).
