'use client';
import { useState, useEffect, useRef } from 'react';
import Scene from './Scene';
import Chat from './Chat';
import Crisis from './Crisis';
import { D, OPT, next, text } from '../lib/engine';

const mail = s => /\S+@\S+\.\S+/.test(s);
const phoneOk = s => /^\+?[0-9\s-]{8,16}$/.test(s);

export default function Home() {
  const [step, setStep] = useState('intro');
  const [out, setOut] = useState(false);
  const [f, setF] = useState({ name: '', phone: '', email: '', age: '', guardian: '', consent: false });
  const [ans, setAns] = useState([]);
  const [pick, setPick] = useState(null);
  const [qOut, setQOut] = useState(false);
  const [note, setNote] = useState('');
  const [res, setRes] = useState(null);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)); };

  useEffect(() => { if (step === 'done') { const t = setTimeout(() => setOn(true), 250); return () => clearTimeout(t); } setOn(false); }, [step]);

  // انتقال سلس بين الخطوات: خروج ثم دخول
  function go(s) { if (out) return; setOut(true); later(() => { setStep(s); setOut(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }, 240); }

  const age = parseInt(f.age, 10), group = age >= 18 ? 'adult' : age >= 12 ? 'teen' : 'child', minor = age < 18;
  const valid = f.name.trim() && phoneOk(f.phone) && mail(f.email) && age > 0 && age < 100 && f.consent && (!minor || mail(f.guardian));
  const cur = next(ans);
  const crisis = ans.some(a => a.id.startsWith('harm') && a.v > 0);

  function answer(v) {
    if (pick !== null || qOut) return;
    setPick(v);
    later(() => {
      setQOut(true);
      later(() => {
        const a = [...ans, { id: cur, v }];
        setAns(a); setPick(null); setQOut(false);
        if (!next(a)) go('note');
      }, 230);
    }, 300);
  }
  async function submit(again) {
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: f.name, phone: f.phone, email: f.email, age, group, guardian: f.guardian, answers: ans, note }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'حدث خطأ');
      setRes(d); if (!again) go('done');
    } catch (e) { setErr(e.message || 'تعذّر الإرسال، حاول مرة أخرى.'); }
    setBusy(false);
  }
  const C = 2 * Math.PI * 88;
  const inp = (k, label, extra = {}) => <label className="field"><span>{label}</span><input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} /></label>;
  const cls = 'step' + (out ? ' out' : '');

  return (
    <>
      <Scene />
      <main>
        <a className="brand" href="/" aria-label="Mentevia - مينتيفيا">
          <img src="/brand/mentevia-favicon.svg" alt="" /><b>mentevia</b><span>مينتيفيا</span>
        </a>

        {step === 'intro' && (
          <section className={cls + ' hero'} key="intro">
            <h1>مساحة هادئة<br />لفهم مشاعرك</h1>
            <p className="lead">أسئلة لطيفة تتكيّف مع إجاباتك، لتساعدك على رؤية نفسك بوضوح. هذه خطوة أولى نحو الفهم، وليست تشخيصًا.</p>
            <button className="btn" onClick={() => go('form')}>ابدأ رحلتك</button>
            <small>تستغرق نحو خمس دقائق، ويمكنك التوقف في أي وقت.</small>
          </section>)}

        {step === 'form' && (
          <section className={cls + ' card'} key="form">
            <h2>قبل أن نبدأ</h2>
            <p className="lead">نحتاج بيانات بسيطة كي يتمكن الأخصائي من التواصل معك عند الحاجة.</p>
            {inp('name', 'الاسم', { type: 'text', autoComplete: 'name' })}
            {inp('phone', 'رقم التواصل (واتساب أو اتصال)', { type: 'tel', dir: 'ltr', placeholder: '01xxxxxxxxx', autoComplete: 'tel' })}
            {f.phone && !phoneOk(f.phone) && <p className="err" style={{ marginTop: -8, marginBottom: 12 }}>اكتب رقمًا صحيحًا من 8 إلى 16 رقمًا.</p>}
            <label className="field"><span>البريد الإلكتروني</span><input type="email" dir="ltr" autoComplete="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></label>
            {inp('age', 'العمر', { type: 'number', inputMode: 'numeric', min: 1, max: 99 })}
            {age > 0 && age < 12 && <p className="err">هذا الفحص غير مناسب لمن هم أقل من 12 سنة. إن كنت قلقًا على طفل، تواصل مع أخصائي نفسي للأطفال.</p>}
            {minor && age >= 12 && inp('guardian', 'البريد الإلكتروني لولي الأمر (مطلوب لمن هم أقل من 18)', { type: 'email', dir: 'ltr' })}
            <label className="check"><input type="checkbox" checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} /><span>أوافق على إرسال إجاباتي ونتيجتي إلى الأخصائي النفسي، وعلى أن يُنشأ لها ملخص آلي بالذكاء الاصطناعي، وأفهم أن هذا فحص مبدئي وليس تشخيصًا{minor ? '، وأن ولي أمري موافق على ذلك' : ''}.</span></label>
            <div className="row"><button className="btn ghost" onClick={() => go('intro')}>رجوع</button><button className="btn" disabled={!valid || group === 'child'} onClick={() => go('quiz')}>متابعة</button></div>
          </section>)}

        {step === 'quiz' && cur && (
          <section className={cls + ' card'} key="quiz">
            <p className="cap">{ans.length < 5 ? 'فكّر في الفترة الماضية بشكل عام' : 'نكمل معك بما يناسب إجاباتك'}</p>
            <div className={'qwrap' + (qOut ? ' out' : '')}>
              <p className="q" key={cur}>{text(cur)}</p>
              <div className="choices">{OPT.map((o, v) => <button key={v} className={'choice' + (pick === v ? ' on' : '')} onClick={() => answer(v)}>{o}</button>)}</div>
            </div>
            {crisis && <Crisis />}
            <div className="row"><button className="btn ghost" disabled={!ans.length || pick !== null} onClick={() => setAns(ans.slice(0, -1))}>السؤال السابق</button><span className="hint">لا توجد إجابة صحيحة أو خاطئة</span></div>
          </section>)}

        {step === 'note' && (
          <section className={cls + ' card'} key="note">
            <h2>هل لديك ما تودّ قوله؟</h2>
            <p className="lead">اختياري. اكتب بحرية أي شيء تحب أن يعرفه الأخصائي عنك.</p>
            <textarea rows="5" value={note} onChange={e => setNote(e.target.value)} maxLength={2000} />
            {crisis && <Crisis />}
            {err && <p className="err" role="alert">{err}</p>}
            <div className="row"><button className="btn ghost" onClick={() => { setAns(ans.slice(0, -1)); go('quiz'); }}>رجوع</button><button className="btn" disabled={busy} onClick={() => submit()}>{busy ? 'جارٍ التحليل والإرسال…' : 'أرسل وأظهر نتيجتي'}</button></div>
          </section>)}

        {step === 'done' && res && (
          <section className={cls + ' card result'} key="done">
            <h2>{res.label}</h2>
            <div className="ring">
              <svg width="200" height="200" viewBox="0 0 210 210" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F5A3BF" /><stop offset="1" stopColor="#D9567F" /></linearGradient></defs>
                <circle cx="105" cy="105" r="88" stroke="rgba(255,255,255,.12)" /><circle cx="105" cy="105" r="88" stroke="url(#rg)" strokeDasharray={C} strokeDashoffset={on ? C * (1 - res.pct / 100) : C} /></svg>
              <div className="num" aria-label={`المؤشر العام ${res.pct}%`}>{res.pct}<small>%</small></div>
            </div>
            <div className="bars">{Object.entries(res.dom).map(([k, v], i) => <div key={k} className="bar"><span>{D[k]}</span><b><i style={{ width: on ? `${Math.max(6, v * 100)}%` : 0, transitionDelay: `${i * 90}ms` }} /></b></div>)}</div>
            <p>{res.message}</p>
            {crisis && <Crisis />}
            <p className="note">{res.emailed ? 'تم إرسال تقريرك إلى الأخصائي النفسي.' : 'لم يُرسل التقرير إلى الأخصائي بسبب خطأ تقني.'} هذه النتيجة فحص مبدئي فقط، والتشخيص يقرره أخصائي مؤهل.
              {!res.emailed && <button className="btn ghost" disabled={busy} onClick={() => submit(true)}>{busy ? 'جارٍ الإرسال…' : 'إعادة إرسال التقرير'}</button>}
              {err && <span className="err" role="alert" style={{ display: 'block' }}>{err}</span>}</p>
          </section>)}
      </main>
      <Chat />
    </>
  );
}
