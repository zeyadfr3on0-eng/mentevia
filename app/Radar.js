import { D } from '../lib/engine';

// خريطة مشاعر: مخطط عنكبوتي للمجالات الأساسية (SVG خفيف بدون مكتبات)
export default function Radar({ keys, values, on }) {
  const cx = 180, cy = 150, R = 92, n = keys.length;
  const pt = (i, f) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; };
  const ring = f => keys.map((_, i) => pt(i, f).join(',')).join(' ');
  const poly = keys.map((k, i) => pt(i, Math.max(0.04, values[k] || 0)).join(',')).join(' ');
  return (
    <svg className="radar" viewBox="0 0 360 300" role="img" aria-label="خريطة المجالات">
      {[0.25, 0.5, 0.75, 1].map(f => <polygon key={f} points={ring(f)} className={'rg' + (f === 0.5 ? ' mid' : '')} />)}
      {keys.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} className="rg" />; })}
      <g className={'rshape' + (on ? ' on' : '')} style={{ transformOrigin: `${cx}px ${cy}px` }}>
        <polygon points={poly} className="rfill" />
        {keys.map((k, i) => { const [x, y] = pt(i, Math.max(0.04, values[k] || 0)); return <circle key={k} cx={x} cy={y} r="3.4" className="rdot" />; })}
      </g>
      {keys.map((k, i) => {
        const [x, y] = pt(i, 1.2), c = Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / n);
        return <text key={k} x={x} y={y + 4} textAnchor={c > 0.25 ? 'start' : c < -0.25 ? 'end' : 'middle'} className="rlab">{D[k]}</text>;
      })}
    </svg>
  );
}
