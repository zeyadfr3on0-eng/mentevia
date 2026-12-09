'use client';
import { useState, useRef, useEffect } from 'react';
import Crisis from './Crisis';
const HI = 'أهلًا بك. أنا هنا لأسمعك. احكِ لي كيف تشعر اليوم. أنا مساعد ذكي ولست بديلًا عن الأخصائي النفسي.';

export default function Chat() {
  const [open, setOpen] = useState(false), [msgs, setMsgs] = useState([]), [txt, setTxt] = useState(''), [busy, setBusy] = useState(false), [crisis, setCrisis] = useState(false);
  const end = useRef(null), inp = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy, open]);
  useEffect(() => { if (open) setTimeout(() => inp.current?.focus(), 350); }, [open]);
  useEffect(() => { const k = e => e.key === 'Escape' && setOpen(false); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);

  async function send(retryText) {
    const t = (retryText ?? txt).trim(); if (!t || busy) return;
    const base = retryText ? msgs.filter(x => !x.err) : msgs;
    const m = retryText ? base : [...base, { role: 'user', text: t }];
    setMsgs(m); setTxt(''); setBusy(true);
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 28000);
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal, body: JSON.stringify({ messages: m.filter(x => !x.err).map(x => ({ role: x.role, text: x.text })) }) });
      clearTimeout(to);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.reply) throw new Error(d.error || 'تعذّر الرد الآن.');
      setMsgs([...m, { role: 'model', text: d.reply }]);
      if (d.crisis) setCrisis(true);
    } catch (e) {
      setMsgs([...m, { role: 'model', text: e.name === 'AbortError' ? 'تأخّر الرد.' : (e.message || 'تعذّر الرد الآن.'), err: true, retry: t }]);
    }
    setBusy(false);
  }
  return (
    <>
      <button className="chat-fab" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="chat-panel">
        <img src="/brand/mentevia-favicon.svg" alt="" />{open ? 'إغلاق' : 'تحدّث معي'}
      </button>
      {open && (
        <div className="chat" id="chat-panel" role="dialog" aria-label="محادثة مع مينتيفيا">
          <div className="chat-h">
            <img src="/brand/mentevia-favicon.svg" alt="" />
            <div><b>مساحة الحديث</b><small>مساعد ذكي، وليس بديلًا عن الأخصائي</small></div>
            <button className="link" onClick={() => setOpen(false)}>إغلاق</button>
          </div>
          <div className="chat-b" aria-live="polite">
            <div className="msg bot">{HI}</div>
            {msgs.map((m, i) => <div key={i} className={'msg ' + (m.err ? 'bad' : m.role === 'user' ? 'me' : 'bot')}>{m.text}{m.err && <button onClick={() => send(m.retry)}>حاول مرة أخرى</button>}</div>)}
            {busy && <div className="msg bot dots" aria-label="يكتب"><i /><i /><i /></div>}
            {crisis && <Crisis />}
            <div ref={end} />
          </div>
          <div className="chat-f">
            <input ref={inp} type="text" maxLength={1000} value={txt} placeholder="اكتب هنا…" aria-label="رسالتك" onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && send()} />
            <button className="btn" disabled={busy || !txt.trim()} onClick={() => send()}>إرسال</button>
          </div>
        </div>)}
    </>
  );
}
