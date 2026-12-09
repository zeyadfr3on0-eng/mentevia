// حد بسيط للطلبات (في الذاكرة، بدون قاعدة بيانات) لحماية مفتاح Gemini من الإساءة
const hits = (globalThis.__hits ||= new Map());
export const ip = req => (req.headers.get('x-forwarded-for') || 'x').split(',')[0].trim();
export function limited(key, max, ms) {
  const now = Date.now(), a = (hits.get(key) || []).filter(t => now - t < ms);
  a.push(now); hits.set(key, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}
