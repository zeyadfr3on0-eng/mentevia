// سلسلة مزوّدين: coarena (claude-fable-5) أولًا، ولو فشل ينتقل تلقائيًا للتالي (Groq ← Cerebras ← OpenRouter ← Gemini).
// أي مزوّد تضع له مفتاحًا في Environment Variables سيدخل السلسلة. يكفي واحد فقط.
// المفاتيح لا توضع في الكود أبدًا، فقط في Vercel ← Settings ← Environment Variables.
const env = k => (process.env[k] || '').trim();

const OPENAI_STYLE = [
  { name: 'coarena', key: 'COARENA_API_KEY', url: () => env('COARENA_URL') || 'https://coarena.ai/api/v1/chat/completions', models: () => [env('COARENA_MODEL') || 'claude-fable-5'], ms: 22000 },
  { name: 'groq', key: 'GROQ_API_KEY', url: () => 'https://api.groq.com/openai/v1/chat/completions', models: () => [env('GROQ_MODEL') || 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'], ms: 12000 },
  { name: 'cerebras', key: 'CEREBRAS_API_KEY', url: () => 'https://api.cerebras.ai/v1/chat/completions', models: () => [env('CEREBRAS_MODEL') || 'gpt-oss-120b'], ms: 12000 },
  { name: 'openrouter', key: 'OPENROUTER_API_KEY', url: () => 'https://openrouter.ai/api/v1/chat/completions', models: () => [env('OPENROUTER_MODEL') || 'meta-llama/llama-3.3-70b-instruct:free'], ms: 14000 },
];

export const configured = () => [...OPENAI_STYLE.filter(p => env(p.key)).map(p => p.name), ...(env('GEMINI_API_KEY') ? ['gemini'] : [])];

async function timed(url, init, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...init, signal: c.signal }); } finally { clearTimeout(t); }
}
const clean = s => (s || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
const flat = c => Array.isArray(c) ? c.map(x => (typeof x === 'string' ? x : x?.text || '')).join('') : c;

async function openaiStyle(p, model, { system, messages, max }, ms) {
  const msgs = [{ role: 'system', content: system }, ...messages];
  const call = body => timed(p.url(), { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env(p.key)}` }, body: JSON.stringify(body) }, ms);
  let r = await call({ model, max_tokens: max, temperature: 0.7, messages: msgs });
  // بعض المزوّدين يرفضون max_tokens أو temperature: نعيد المحاولة بالطلب البسيط (نفس صيغة curl)
  if (r.status === 400 || r.status === 422) r = await call({ model, messages: msgs });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 160)}`);
  const d = await r.json();
  return clean(flat(d?.choices?.[0]?.message?.content));
}

async function gemini({ system, messages, max }, ms) {
  const model = env('GEMINI_MODEL') || 'gemini-flash-latest';
  const generationConfig = { maxOutputTokens: Math.max(max, 1024), temperature: 0.7 };
  if (/2\.5-flash/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  const r = await timed(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, generationConfig, contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) })
  }, ms);
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 160)}`);
  const d = await r.json();
  return clean(d?.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join(''));
}

/** messages: [{role:'user'|'assistant', content}] → { text, provider } أو { text:null, errors }
 *  budget: أقصى وقت إجمالي بالمللي ثانية لكل المحاولات (حتى لا يتجاوز حدّ Vercel ويظهر خطأ للمستخدم). */
export async function ask({ system, messages, max = 700, budget = 24000 }) {
  const t0 = Date.now(), left = () => budget - (Date.now() - t0), errors = [];
  for (const p of OPENAI_STYLE) {
    if (!env(p.key)) continue;
    for (const model of p.models()) {
      if (left() < 2500) { errors.push(`${p.name}/${model}: skipped (time budget)`); continue; }
      try { const text = await openaiStyle(p, model, { system, messages, max }, Math.min(p.ms, left())); if (text) return { text, provider: `${p.name}/${model}` }; errors.push(`${p.name}/${model}: empty`); }
      catch (e) { errors.push(`${p.name}/${model}: ${e.name === 'AbortError' ? 'timeout' : e.message}`); }
    }
  }
  if (env('GEMINI_API_KEY') && left() >= 2500) {
    try { const text = await gemini({ system, messages, max }, Math.min(12000, left())); if (text) return { text, provider: 'gemini' }; errors.push('gemini: empty'); }
    catch (e) { errors.push(`gemini: ${e.name === 'AbortError' ? 'timeout' : e.message}`); }
  }
  if (errors.length) console.error('[ai] all providers failed:', errors.join(' | '));
  return { text: null, errors };
}
