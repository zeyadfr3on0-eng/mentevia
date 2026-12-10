'use client';
import { useState, useEffect, useRef } from 'react';
import Scene from './Scene';
import Crisis from './Crisis';
import Radar from './Radar';
import { D, INFO, OPT, SKIP, CORE, EXTRA, dom, next, left, phase, text } from '../lib/engine';

const mail = s => /\S+@\S+\.\S+/.test(s);
const phoneOk = s => /^\+?[0-9\s-]{8,16}$/.test(s);
const HEAD = ['مساحة', 'هادئة', 'لفهم', 'مشاعرك'];
const FEEL = ['الحب', 'الخوف', 'الغضب', 'الأمل', 'الوحدة', 'الفرح'];
const RADAR = ['aband', 'rel', 'ident', 'imp', 'harm', 'mood', 'empty', 'anger', 'para', 'diss'];

export default function Home() {
  const [step, setStep] = useState('intro');
  const [out, setOut] = useState(false);
  const [stage, setStage] = useState(0);
  const [tk, setTk] = useState(0);
  const hero = useRef(null);
  const [fast, setFast] = useState(false);
  const [f, setF] = useState({ name: '', phone: '', email: '', age: '', guardian: '', consent: false });
  const [touched, setTouched] = useState({});
  const [ans, setAns] = useState([]);
  const [pick, setPick] = useState(null);
  const [qOut, setQOut] = useState(false);
  const [note, setNote] = useState('');
  const [res, setRes] = useState(null);
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const timers = useRef([]);
  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // مقدمة سينمائية: الشجرة تنمو، مشاعر تتعاقب، ثم العنوان كلمة كلمة، ثم زر البدء (تعمل دائمًا ويمكن تخطيها)
  useEffect(() => {
    let seen = false; try { seen = !!sessionStorage.getItem('mv_seen'); } catch (e) {}
    const t = seen ? [60, 200, 450, 800, 1100] : [400, 1100, 3300, 4800, 5400];
    t.forEach((ms, i) => later(() => setStage(i + 1), ms));
    if (seen) setFast(true);
  }, []);
  useEffect(() => {
    if (stage !== 2 || fast) return;
    setTk(0); const id = setInterval(() => setTk(x => Math.min(x + 1, FEEL.length - 1)), 350);
    return () => clearInterval(id);
  }, [stage, fast]);
  useEffect(() => { if (stage === 5) try { sessionStorage.setItem('mv_seen', '1'); } catch (e) {} }, [stage]);
  function skipIntro() { if (stage >= 5) return; setFast(true); setStage(5); window.dispatchEvent(new Event('mv:skip')); }
  function glow(e) { const el = hero.current; if (el) { el.style.setProperty('--mx', e.clientX + 'px'); el.style.setProperty('--my', e.clientY + 'px'); } }

  useEffect(() => { if (step === 'done') { const t = setTimeout(() => setOn(true), 300); return () => clearTimeout(t); } setOn(false); }, [step]);

  function go(s) { if (out) return; setOut(true); later(() => { setStep(s); setOut(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }, 240); }

  const age = parseInt(f.age, 10), group = age >= 18 ? 'adult' : age >= 12 ? 'teen' : 'child', minor = age < 18;
  const ok = { name: f.name.trim().length > 1, phone: phoneOk(f.phone), email: mail(f.email), age: age >= 12 && age < 100, guardian: !minor || mail(f.guardian) };
  const valid = ok.name && ok.phone && ok.email && ok.age && ok.guardian && f.consent;
  const cur = next(ans), ph = phase(ans);
  const crisis = ans.some(a => dom(a.id) === 'harm' && a.v > 0);
  const n = ans.length, prog = cur ? n / (n + left(ans) + (ph === 'ctx' ? 0 : 4)) : 1;

  function answer(v) {
    if (pick !== null || qOut || !cur) return;
    setPick(v);
    later(() => {
      setQOut(true);
      later(() => {
        const a = [...ans, { id: cur, v }];
        setAns(a); setPick(null); setQOut(false);
        if (!next(a)) go('note');
      }, 200);
    }, 260);
  }
  // اختصار لوحة المفاتيح: 1 إلى 4 للإجابة، 0 للتخطي
  useEffect(() => {
    if (step !== 'quiz') return;
    const k = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey) return; if (/^[1-4]$/.test(e.key)) answer(+e.key - 1); else if (e.key === '0') answer(SKIP); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });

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
  const field = (k, label, extra = {}, msg) => (
    <label className="field"><span>{label}</span>
      <input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} onBlur={() => setTouched({ ...touched, [k]: true })} aria-invalid={touched[k] && !ok[k] ? 'true' : undefined} {...extra} />
      {touched[k] && !ok[k] && msg && <em className="err">{msg}</em>}
    </label>);
  const cls = 'step' + (out ? ' out' : '');
  const fin = step === 'intro' && stage >= 5;

  return (
    <>
      <Scene />
      <main className={step === 'intro' ? 'is-intro' : ''}>
        {step !== 'intro' && (
          <a className="brand" href="/" aria-label="Mentevia - مينتيفيا">
            <img src="/brand/mentevia-favicon.svg" alt="" /><b>mentevia</b><span>مينتيفيا</span>
          </a>)}

        {step === 'intro' && (
          <section ref={hero} className={cls + ' hero' + (fast ? ' fast' : '')} key="intro" onClick={skipIntro} onPointerMove={glow}>
            <div className={'mark' + (stage >= 1 ? ' in' : '')}><i className="halo" /><img src="/brand/mentevia-mark.svg" alt="Mentevia" /></div>
            <p className={'wordmark' + (stage >= 1 ? ' in' : '')}><b>mentevia</b><span>مينتيفيا</span></p>
            <div className="titlebox">
              <p className={'ticker' + (stage === 2 && !fast ? ' in' : '')} aria-hidden="true"><small>أحيانًا تتزاحم داخلنا مشاعر كثيرة</small><b key={tk}>{FEEL[tk]}</b></p>
              <h1 className={stage >= 3 ? 'in' : ''} aria-label="مساحة هادئة لفهم مشاعرك">
                {HEAD.map((w, i) => <span key={w} className="w" style={{ '--i': i }} aria-hidden="true">{w}{i === 1 ? <br /> : ' '}</span>)}
              </h1>
            </div>
            <p className={'lead' + (stage >= 4 ? ' in' : '')}>أسئلة لطيفة تتكيّف مع إجاباتك، لتساعدك على رؤية نفسك بوضوح. هذه خطوة أولى نحو الفهم، وليست تشخيصًا.</p>
            <div className={'cta' + (fin ? ' in' : '')}>
              <button className="btn big" tabIndex={fin ? 0 : -1} onClick={e => { e.stopPropagation(); go('form'); }}>ابدأ رحلتك</button>
              <small>تستغرق نحو عشر دقائق، ويمكنك التوقف في أي وقت.</small>
            </div>
            {!fin && <button className="skip" onClick={skipIntro}>تخطّي</button>}
          </section>)}

        {step === 'form' && (
          <section className={cls + ' card'} key="form">
            <h2>قبل أن نبدأ</h2>
            <p className="lead">نحتاج بيانات بسيطة كي يتمكن الأخصائي من التواصل معك عند الحاجة. بياناتك لا تُحفظ في أي قاعدة بيانات.</p>
            {field('name', 'الاسم', { type: 'text', autoComplete: 'name' }, 'اكتب اسمك.')}
            {field('phone', 'رقم التواصل (واتساب أو اتصال)', { type: 'tel', dir: 'ltr', placeholder: '01xxxxxxxxx', autoComplete: 'tel' }, 'اكتب رقمًا صحيحًا من 8 إلى 16 رقمًا.')}
            {field('email', 'البريد الإلكتروني', { type: 'email', dir: 'ltr', autoComplete: 'email' }, 'اكتب بريدًا إلكترونيًا صحيحًا.')}
            {field('age', 'العمر', { type: 'number', inputMode: 'numeric', min: 1, max: 99 })}
            {age > 0 && age < 12 && <p className="err">هذا الفحص غير مناسب لمن هم أقل من 12 سنة. إن كنت قلقًا على طفل، تواصل مع أخصائي نفسي للأطفال.</p>}
            {minor && age >= 12 && field('guardian', 'البريد الإلكتروني لولي الأمر (مطلوب لمن هم أقل من 18)', { type: 'email', dir: 'ltr' }, 'اكتب بريد ولي الأمر.')}
            <label className="check"><input type="checkbox" checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} /><span>أوافق على إرسال إجاباتي ونتيجتي إلى الأخصائي النفسي، وأفهم أن هذا فحص مبدئي وليس تشخيصًا{minor ? '، وأن ولي أمري موافق على ذلك' : ''}.</span></label>
            <div className="row"><button className="btn ghost" onClick={() => go('intro')}>رجوع</button><button className="btn" disabled={!valid} onClick={() => go('ready')}>متابعة</button></div>
          </section>)}

        {step === 'ready' && (
          <section className={cls + ' card ready'} key="ready">
            <h2>خذ لحظة قبل البدء</h2>
            <div className="breath" aria-hidden="true"><i /><i /><span className="b-in">شهيق</span><span className="b-out">زفير</span></div>
            <ul className="tips">
              <li>لا توجد إجابة صحيحة أو خاطئة، أجب بما يشبهك فعلًا.</li>
              <li>الأسئلة تتغيّر بحسب إجاباتك، فقد تطول أو تقصر.</li>
              <li>يمكنك تخطي أي سؤال لا ترغب في الإجابة عنه.</li>
              <li>اضغط 1 إلى 4 على لوحة المفاتيح للإجابة بسرعة.</li>
            </ul>
            <div className="row"><button className="btn ghost" onClick={() => go('form')}>رجوع</button><button className="btn" onClick={() => go('quiz')}>أنا جاهز</button></div>
          </section>)}

        {step === 'quiz' && cur && (
          <section className={cls + ' card quiz'} key="quiz">
            <div className="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(prog * 100)}><i style={{ transform: `scaleX(${prog})` }} /></div>
            <p className="cap" key={ph + (ph === 'deep' ? dom(cur) : '')}>{ph === 'screen' ? 'فكّر في الفترة الماضية بشكل عام' : ph === 'deep' ? `نتعمّق قليلًا: ${D[dom(cur)]}` : 'عن خلفيتك، وكل الأسئلة هنا اختيارية'}</p>
            <div className={'qwrap' + (qOut ? ' out' : '')}>
              <p className="q" key={cur} id="qtext">{text(cur)}</p>
              <div className="choices" role="radiogroup" aria-labelledby="qtext">
                {OPT.map((o, v) => <button key={v} role="radio" aria-checked={pick === v} className={'choice' + (pick === v ? ' on' : '')} onClick={() => answer(v)}><i className={'dot d' + v} /><span>{o}</span><kbd>{v + 1}</kbd></button>)}
              </div>
            </div>
            {crisis && <Crisis />}
            <div className="row">
              <button className="btn ghost" disabled={!ans.length || pick !== null} onClick={() => setAns(ans.slice(0, -1))}>السؤال السابق</button>
              <button className="link" disabled={pick !== null} onClick={() => answer(SKIP)}>أفضّل ألا أجيب</button>
            </div>
          </section>)}

        {step === 'note' && (
          <section className={cls + ' card'} key="note">
            <h2>هل لديك ما تودّ قوله؟</h2>
            <p className="lead">اختياري. اكتب بحرية أي شيء تحب أن يعرفه الأخصائي عنك.</p>
            <textarea rows="5" value={note} onChange={e => setNote(e.target.value)} maxLength={2000} aria-label="ملاحظتك" />
            {crisis && <Crisis />}
            {err && <p className="err" role="alert">{err}</p>}
            <div className="row"><button className="btn ghost" onClick={() => { setAns(ans.slice(0, -1)); go('quiz'); }}>رجوع</button><button className="btn" disabled={busy} onClick={() => submit()}>{busy ? 'جارٍ الإرسال…' : 'أرسل وأظهر نتيجتي'}</button></div>
          </section>)}

        {step === 'done' && res && (
          <section className={cls + ' card result'} key="done">
            <h2>{res.label}</h2>
            <div className="ring">
              <svg width="200" height="200" viewBox="0 0 210 210" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F5A3BF" /><stop offset="1" stopColor="#D9567F" /></linearGradient></defs>
                <circle cx="105" cy="105" r="88" stroke="rgba(255,255,255,.12)" /><circle cx="105" cy="105" r="88" stroke="url(#rg)" strokeDasharray={C} strokeDashoffset={on ? C * (1 - res.pct / 100) : C} /></svg>
              <div className="num" aria-label={`المؤشر العام ${res.pct}%`}>{res.pct}<small>%</small></div>
            </div>
            <p className="msg">{res.message}</p>
            {(crisis || res.harm) && <Crisis />}
            <h3>خريطة مشاعرك</h3>
            <Radar keys={RADAR} values={res.dom} on={on} />
            <h3>تفاصيل كل مجال</h3>
            <p className="hint">اضغط على أي مجال لتعرف ما الذي يقيسه.</p>
            <div className="doms">
              {[...CORE.flat(), ...EXTRA].filter(d => res.dom[d] !== undefined).map((d, i) => {
                const v = res.dom[d], o = open === d;
                return (
                  <div key={d} className={'dom' + (o ? ' open' : '')}>
                    <button aria-expanded={o} onClick={() => setOpen(o ? null : d)}>
                      <span>{D[d]}</span><b><i style={{ width: on ? `${Math.max(6, v * 100)}%` : 0, transitionDelay: `${i * 70}ms` }} /></b><em>{Math.round(v * 100)}%</em>
                    </button>
                    <div className="info" hidden={!o}><p>{INFO[d]}</p></div>
                  </div>);
              })}
            </div>
            <p className="note">{res.emailed ? 'تم إرسال تقريرك إلى الأخصائي النفسي.' : 'لم يُرسل التقرير إلى الأخصائي بسبب خطأ تقني.'} هذه النتيجة فحص مبدئي فقط، والتشخيص يقرره أخصائي مؤهل.
              {!res.emailed && <button className="btn ghost" disabled={busy} onClick={() => submit(true)}>{busy ? 'جارٍ الإرسال…' : 'إعادة إرسال التقرير'}</button>}
              {err && <span className="err" role="alert" style={{ display: 'block' }}>{err}</span>}</p>
          </section>)}
      </main>
    </>
  );
}
