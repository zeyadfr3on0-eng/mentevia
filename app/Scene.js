'use client';
import { useEffect, useRef } from 'react';

/* ألوان الأغصان (فاتحة قليلًا لتظهر على الخلفية الداكنة) */
const TRUNK = [112, 62, 102], TIP = [176, 108, 150];
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => 1 - Math.pow(1 - t, 3);
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* شجرة: الأطوال بوحدات نسبية (الجذع = 100) وتُضرب في مقياس الشاشة وقت الرسم */
function makeBranch(r, len, w, rel, depth, max) {
  const b = { len, w, rel, depth, off: 0, vel: 0, kids: [], ph: r() * 6.28, curve: (r() - 0.5) * 0.2 * len, bl: null, sx: 0, sy: 0, ex: 0, ey: 0, a: 0 };
  if (depth >= max - 1) {
    const n = depth === max ? 11 : 4, spread = depth === max ? 26 : 13;
    b.bl = Array.from({ length: n }, (_, i) => ({ dx: (r() - 0.5) * 2 * spread, dy: (r() - 0.8) * spread * 1.2, r: 3.6 + r() * 4.6, k: i % 4 === 3 ? 2 : i % 3 === 0 ? 1 : 0, ph: r() * 6.28 }));
  }
  if (depth < max) {
    const n = depth === 0 ? 1 : r() < 0.3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const spread = n === 1 ? (r() - 0.5) * 0.3 : (i / (n - 1) - 0.5) * (1.0 + r() * 0.55);
      b.kids.push(makeBranch(r, len * (0.72 + r() * 0.1), w * 0.68, spread + (r() - 0.5) * 0.18, depth + 1, max));
    }
  }
  return b;
}

function sprite(c0, c1, c2) {
  const s = 64, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(22, 20, 2, 32, 32, 30);
  gr.addColorStop(0, c0); gr.addColorStop(0.55, c1); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
  return cv;
}

export default function Scene() {
  const back = useRef(null), front = useRef(null);

  useEffect(() => {
    const cb = back.current, cf = front.current;
    const gb = cb.getContext('2d'), gf = cf.getContext('2d');
    /* تقليل الحركة: نوقف الحركة الذاتية والبتلات، لكن تفاعل الأغصان مع الماوس يبقى شغّالًا */
    const amb = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
    const spr = [sprite('#F6D3E0', '#DE8FAE', '#B04A74'), sprite('#FBE6EE', '#E7A8C0', '#C46489'), sprite('#FFF2F6', '#F3CFDD', '#E1A1B9')];
    let W = 0, H = 0, dpr = 1, trees = [], petals = [], raf = 0, last = 0, spawnT = 0;
    /* نمو الشجرة عند الدخول: gt من 0 إلى 1 (أسرع لمن شاهد المقدمة في هذه الجلسة، وفوري مع تقليل الحركة) */
    let seen = false; try { seen = !!sessionStorage.getItem('mv_seen'); } catch (e) {}
    let gt = amb ? 0 : 1, gdur = seen ? 1500 : 4600;
    const onSkip = () => { gdur = Math.min(gdur, 700); };
    const mouse = { x: -9999, y: -9999, px: -9999, py: -9999, speed: 0, on: false };

    function build() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      for (const c of [cb, cf]) { c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px'; }
      gb.setTransform(dpr, 0, 0, dpr, 0, 0); gf.setTransform(dpr, 0, 0, dpr, 0, 0);
      const m = W < 600 ? 0.5 : 1, wide = W > 760, R = Math.max(150, Math.min(W, H) * 0.3);
      const defs = [
        { x: W + 20, y: H + 8, a: -0.2, sc: (0.21 * H) / 100 * m, max: 6, seed: 11, R },
        { x: -8, y: H + 8, a: 0.3, sc: (0.15 * H) / 100 * m, max: 5, seed: 23, R: R * 0.9 },
        { x: W + 10, y: H * 0.1, a: -1.75, sc: (0.12 * H) / 100 * m, max: 5, seed: 5, R: R * 0.85 },
      ];
      if (wide) defs.push({ x: -10, y: H * 0.38, a: 1.45, sc: (0.09 * H) / 100, max: 4, seed: 9, R: R * 0.8 });
      trees = defs.map((d, i) => ({ ...d, delay: i * 0.07, gp: 1, root: makeBranch(rng(d.seed), 100, 15, 0, 0, d.max) }));
      trees.forEach(t => { t.gp = clamp((gt - t.delay) / (1 - t.delay)); }); tips.length = 0; trees.forEach(t => collectTips(t.root, t));
    }

    /* ---------- فيزياء الأغصان ---------- */
    function step(b, x, y, pa, t, k, tr) {
      b.sx = x; b.sy = y;
      const gr = ease(clamp(tr.gp * (tr.max + 1.4) - b.depth * 0.85)); b.g = gr;
      const sc = tr.sc, a = pa + b.rel + b.off, L = b.len * sc * gr;
      const ex = x + Math.sin(a) * L, ey = y - Math.cos(a) * L;
      b.vel += amb * (Math.sin(t * 0.0008 + b.ph + x * 0.004) * 0.00045 * (1 + b.depth * 0.6) + Math.sin(t * 0.0003 + b.ph * 2) * 0.0003) * k;
      if (mouse.on) {
        /* ميل عام: كل الأغصان تميل ناحية الماوس في أي مكان على الشاشة */
        b.vel += (mouse.x / W - 0.5) * 0.0009 * k;
        /* دفع قوي عند الاقتراب من طرف الغصن */
        const dx = ex - mouse.x, dy = ey - mouse.y, d = Math.hypot(dx, dy);
        if (d < tr.R && d > 0.5) {
          const f = 1 - d / tr.R, tg = (dx / d) * Math.cos(a) + (dy / d) * Math.sin(a);
          b.vel += tg * f * f * (0.0065 + b.depth * 0.002) * (1 + Math.min(mouse.speed, 40) * 0.04) * k;
          if (amb && b.bl && gt >= 1 && mouse.speed > 8 && Math.random() < 0.04 && petals.length < 40) spawn(ex, ey);
        }
      }
      b.vel -= b.off * 0.02 * k; b.vel *= Math.pow(0.93, k); b.off += b.vel * k;
      if (b.off > 0.9) b.off = 0.9; else if (b.off < -0.9) b.off = -0.9;
      b.ex = ex; b.ey = ey; b.a = a;
      for (const c of b.kids) step(c, ex, ey, a, t, k, tr);
    }
    function drawBranch(b, tr) {
      if (b.g < 0.01) return;
      const sc = tr.sc, w0 = b.w * sc * Math.min(1, b.g * 1.6), w1 = w0 * 0.74, dx = Math.sin(b.a), dy = -Math.cos(b.a), nx = -dy, ny = dx;
      const cx = (b.sx + b.ex) / 2 + nx * b.curve * sc, cy = (b.sy + b.ey) / 2 + ny * b.curve * sc;
      const N = 6, L = [], R = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, u = 1 - t;
        const px = u * u * b.sx + 2 * u * t * cx + t * t * b.ex, py = u * u * b.sy + 2 * u * t * cy + t * t * b.ey;
        const tx = 2 * u * (cx - b.sx) + 2 * t * (b.ex - cx), ty = 2 * u * (cy - b.sy) + 2 * t * (b.ey - cy), l = Math.hypot(tx, ty) || 1;
        const w = (w0 + (w1 - w0) * t) / 2;
        L.push([px - (ty / l) * w, py + (tx / l) * w]); R.push([px + (ty / l) * w, py - (tx / l) * w]);
      }
      gb.fillStyle = mix(TRUNK, TIP, Math.min(1, b.depth / 5));
      gb.beginPath(); gb.moveTo(L[0][0], L[0][1]);
      for (const p of L) gb.lineTo(p[0], p[1]);
      for (let i = R.length - 1; i >= 0; i--) gb.lineTo(R[i][0], R[i][1]);
      gb.closePath(); gb.fill();
      gb.beginPath(); gb.arc(b.ex, b.ey, w1 / 2, 0, 7); gb.fill();
      for (const c of b.kids) drawBranch(c, tr);
    }
    function drawBlossoms(b, tr, t) {
      if (b.bl) for (const o of b.bl) {
        const bf = ease(clamp((tr.gp - 0.62 - (o.ph / 6.28) * 0.22) / 0.2));
        if (bf <= 0.01) continue;
        const r = (o.r * tr.sc * 1.05 + 2) * bf, x = b.ex + o.dx * tr.sc + Math.sin(t * 0.0012 * amb + o.ph) * 1.6, y = b.ey + o.dy * tr.sc + Math.cos(t * 0.001 * amb + o.ph) * 1.2;
        gb.globalAlpha = (o.k === 2 ? 0.8 : 0.92) * bf;
        gb.drawImage(spr[o.k], x - r, y - r, r * 2, r * 2);
      }
      for (const c of b.kids) drawBlossoms(c, tr, t);
    }
    function paintTrees(t, k) {
      gb.clearRect(0, 0, W, H);
      for (const tr of trees) { step(tr.root, tr.x, tr.y, tr.a, t, k, tr); drawBranch(tr.root, tr); }
      for (const tr of trees) drawBlossoms(tr.root, tr, t);
      gb.globalAlpha = 1;
    }

    /* ---------- بتلات هادئة تتساقط من الأغصان ---------- */
    const tips = [];
    function collectTips(b, tr) { if (b.bl && !b.kids.length) tips.push([b, tr]); b.kids.forEach(c => collectTips(c, tr)); }
    function spawn(x, y) {
      petals.push({ x, y, vx: (Math.random() - 0.5) * 1.2, vy: 0.2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.08, s: 4 + Math.random() * 3.5, life: 1, c: Math.random() < 0.5 ? '#E7A8C0' : '#F3CFDD' });
    }
    function paintPetals(t, k) {
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.life -= 0.0012 * k;
        p.vy += 0.012 * k; p.vy = Math.min(p.vy, 0.9);
        p.vx += Math.sin(t * 0.002 + p.rot * 3) * 0.012 * k;
        if (mouse.on) { const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy); if (d < 110 && d > 1) { const f = (1 - d / 110) * 0.35 * k; p.vx += (dx / d) * f; p.vy += (dy / d) * f; } }
        p.vx *= 0.985; p.x += p.vx * k; p.y += p.vy * k; p.rot += p.vr * k;
        if (p.life <= 0 || p.y > H + 20 || p.x < -30 || p.x > W + 30) { petals.splice(i, 1); continue; }
        gf.save(); gf.translate(p.x, p.y); gf.rotate(p.rot); gf.globalAlpha = Math.min(1, p.life * 1.6) * 0.8; gf.fillStyle = p.c;
        gf.beginPath(); gf.ellipse(0, 0, p.s * 0.55, p.s, 0, 0, 7); gf.fill(); gf.restore();
      }
    }

    /* ---------- الحلقة ---------- */
    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(now - (last || now), 50) || 16.7; last = now;
      const k = dt / 16.67;
      if (gt < 1) { gt = Math.min(1, gt + dt / gdur); for (const tr of trees) tr.gp = clamp((gt - tr.delay) / (1 - tr.delay)); }
      mouse.speed *= Math.pow(0.9, k);
      paintTrees(now, k);
      gf.clearRect(0, 0, W, H);
      spawnT -= dt;
      if (amb && gt >= 1 && spawnT <= 0 && petals.length < 18 && tips.length) { const [b] = tips[(Math.random() * tips.length) | 0]; spawn(b.ex, b.ey); spawnT = 1200 + Math.random() * 1800; }
      paintPetals(now, k);
    }

    /* ---------- الأحداث (المؤشر الأصلي للماوس يبقى ظاهرًا دائمًا) ---------- */
    let tm = 0;
    function move(e) {
      const first = !mouse.on;
      mouse.px = mouse.x; mouse.py = mouse.y; mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
      if (first) { mouse.px = mouse.x; mouse.py = mouse.y; }
      const d = Math.hypot(mouse.x - mouse.px, mouse.y - mouse.py);
      mouse.speed = Math.max(mouse.speed * 0.6, d);
      if (e.pointerType === 'touch') { clearTimeout(tm); tm = setTimeout(() => { mouse.on = false; }, 900); }
    }
    const leave = () => { mouse.on = false; };
    let rt = 0; const onResize = () => { clearTimeout(rt); rt = setTimeout(build, 120); };
    const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };

    build();
    for (const tr of trees) tr.gp = clamp((gt - tr.delay) / (1 - tr.delay));
    addEventListener('mv:skip', onSkip);
    addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('mouseleave', leave);
    addEventListener('resize', onResize); document.addEventListener('visibilitychange', vis);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(rt); clearTimeout(tm);
      removeEventListener('pointermove', move); removeEventListener('mv:skip', onSkip);
      document.documentElement.removeEventListener('mouseleave', leave);
      removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  return (
    <>
      <canvas ref={back} className="scene scene-back" aria-hidden="true" />
      <canvas ref={front} className="scene scene-front" aria-hidden="true" />
    </>
  );
}
