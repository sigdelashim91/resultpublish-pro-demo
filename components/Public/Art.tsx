import React from 'react';
import Child, { CHILDREN } from './Child';
import { HILLS } from './hills';

// All drawings of the website. Flat shapes in code, so there are no pictures to download.

// The rubber stamp, with uneven ink.
export const Stamp = ({ className = '', ne = 'उत्तीर्ण', en = 'PASSED' }: { className?: string; ne?: string; en?: string }) => (
  <svg className={`stamp ${className}`} viewBox="0 0 300 168" role="img" aria-label={en.toLowerCase()}>
    <filter id="stamp-ink" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency=".16 .2" numOctaves="3" seed="7" result="n" />
      <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -8 6.1" result="m" />
      <feComposite in="SourceGraphic" in2="m" operator="in" />
    </filter>
    <g filter="url(#stamp-ink)" fill="none" stroke="currentColor">
      <rect x="6" y="6" width="288" height="156" rx="14" strokeWidth="9" /><rect x="19" y="19" width="262" height="130" rx="7" strokeWidth="3" />
      <g fill="currentColor" stroke="none" textAnchor="middle" className="stamp-text"><text x="150" y="96" fontSize="70">{ne}</text><text x="150" y="136" fontSize="30" letterSpacing="3">{en}</text></g>
    </g>
  </svg>
);

// The same small unevenness every time, so nothing looks measured.
const uneven = (i: number, by: number) => (Math.abs(Math.sin(i * 127.1 + by * 7.7) * 43758.5) % 1 - .5) * 2 * by;

// Marigolds strung along the top edge of a marksheet.
export const Garland = () => (
  <svg className="garland" viewBox="0 0 432 80" aria-hidden="true">
    <path d="M6 14Q110 68 214 15Q322 68 426 14" fill="none" stroke="#7a5a1c" strokeWidth="1.5" />
    {Array.from({ length: 35 }, (_, k) => {
      const t = k / 34, y = 14 + Math.sin((t === 1 ? 1 : (t * 2) % 1) * Math.PI) * 28 + uneven(k, 1.8), r = 8.6 + uneven(k + 9, 1.7), n = 9;
      const petals = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + k, b = a + 3.14 / n; return `${i ? 'Q' : 'M'}${i ? `${(Math.cos(a - 3.14 / n) * r * 1.22).toFixed(1)} ${(Math.sin(a - 3.14 / n) * r * 1.22).toFixed(1)} ` : ''}${(Math.cos(a) * r * .9).toFixed(1)} ${(Math.sin(a) * r * .9).toFixed(1)}${i === n - 1 ? `Q${(Math.cos(b) * r * 1.22).toFixed(1)} ${(Math.sin(b) * r * 1.22).toFixed(1)} ${(Math.cos(k) * r * .9).toFixed(1)} ${(Math.sin(k) * r * .9).toFixed(1)}z` : ''}`; }).join('');
      return <g key={k} transform={`translate(${(8 + t * 416 + uneven(k + 3, 1.6)).toFixed(1)} ${y.toFixed(1)})`}><path d={petals} fill={['#e2620e', '#ee8516', '#e2620e', '#f4a321', '#d9540b'][(k * 3) % 5]} /><path d={petals} fill="#a63f05" fillOpacity=".28" transform="scale(.56) rotate(20)" /></g>;
    })}
  </svg>
);

const rope = (x: number) => -10 + 42 * (1 - ((x - 690) / 780) ** 2);
export const Flags = () => (
  <svg className="flags" viewBox="0 0 1440 120" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <path d={`M-40 ${rope(-40)}${Array.from({ length: 77 }, (_, i) => `L${i * 20 - 40} ${rope(i * 20 - 40)}`).join('')}`} fill="none" stroke="#5b4a2c" strokeWidth="1.5" />
    {Array.from({ length: 36 }, (_, i) => { const x = i * 41 - 20 + uneven(i, 3), w = 30 + uneven(i + 5, 3), h = 31 + uneven(i + 2, 4), s = uneven(i + 7, 3);
      return <g key={i} className="flag" style={{ '--i': i } as React.CSSProperties}><path fill={['#2b62a0', '#f7f2e4', '#bf3422', '#2f7348', '#f0d468'][i % 5]} d={`M${x} ${rope(x)}L${x + w} ${rope(x + w)}L${x + w + s} ${rope(x + w) + h}Q${x + w / 2} ${rope(x) + h + uneven(i, 4)} ${x + s} ${rope(x) + h - 1}z`} /><path fill="none" stroke="#2a2118" strokeOpacity=".38" strokeWidth="1.3" strokeDasharray="4 1.5 7 2" d={`M${x + 5} ${rope(x) + 10}h${w - 10}M${x + 5} ${rope(x) + 16}h${w - 11}M${x + 6} ${rope(x) + 22}h${w - 13}`} /></g>; })}
  </svg>
);

const layer = (name: string) => HILLS.filter(([g]) => g === name).map(([, fill, d, edge], i) => { const [stroke, width] = edge.split(' '); return <path key={i} fill={fill} d={d} stroke={stroke || undefined} strokeWidth={width} strokeLinecap="round" />; });
export const Hills = () => (
  <svg className="hills" viewBox="0 0 1440 560" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g className="clouds">{layer('cloud')}</g><g className="far-range"><g className="up">{layer('far')}</g></g><g className="up" style={{ '--i': 1 } as React.CSSProperties}>{layer('mid')}</g>
    <g className="up" style={{ '--i': 2 } as React.CSSProperties}>{layer('near')}
      <path stroke="#e8e2d0" strokeWidth="3.500" d="M404 508V384" /><path fill="#c21f3a" stroke="#1f3f8f" strokeWidth="3" strokeLinejoin="round" d="M406 386 440 407 418 409 442 434 406 434z" /><path fill="#fff" d="M411 401a5 5 0 0 0 10 0 5.500 5.500 0 0 1-10 0zM416 419l1.500 3 3.200-.8-.8 3.200 3 1.500-3 1.500.8 3-3.200-.6-1.500 3-1.500-3-3.200.6.8-3-3-1.500 3-1.500-.8-3.200 3.200.8z" transform="translate(0 -1)" /></g>
    <g className="walkers">{CHILDREN.map((c, i) => <g key={i} transform={`translate(${[338, 234, 142][i]} ${[543, 549, 545][i]}) scale(${[.76, .71, .62][i]})`}><g style={{ '--c': i } as React.CSSProperties}><Child look={c} /></g></g>)}</g>
  </svg>
);

// Protractor, set square and ruler.
const cm = Array.from({ length: 50 }, (_, i) => `M${312 + i * 12} 690v${i % 5 ? 14 : 28}`).join('');
const degrees = Array.from({ length: 35 }, (_, i) => { const a = (i + 1) * 5 * Math.PI / 180, r = (i + 1) % 6 ? 252 : 236; return `M${650 - 270 * Math.cos(a)} ${330 - 270 * Math.sin(a)}L${650 - r * Math.cos(a)} ${330 - r * Math.sin(a)}`; }).join('');
export const Tools = () => (
  <div className="tools" aria-hidden="true"><svg viewBox="0 0 700 800" preserveAspectRatio="xMidYMin slice">
    <g className="tool" style={{ '--i': 1 } as React.CSSProperties}><path fill="#ffc928" d="M380 330a270 270 0 0 1 540 0H780a130 130 0 0 0-260 0z" /><path stroke="#0d1f45" strokeWidth="2.500" d={degrees} /><path fill="none" stroke="#0d1f45" strokeWidth="2" d="M494 330a156 156 0 0 1 312 0" />{[20, 40, 60, 80, 100, 120, 140, 160].map((n) => { const r = n * Math.PI / 180; return <text key={n} className="mark" fill="#0d1f45" textAnchor="middle" transform={`translate(${650 - 214 * Math.cos(r)} ${330 - 214 * Math.sin(r)}) rotate(${n - 90})`}>{n}</text>; })}</g>
    <g className="tool" style={{ '--i': 2 } as React.CSSProperties}><path fill="#f4f1e6" fillRule="evenodd" d="M-60 860V430l430 430zM10 790h190L10 600z" /><path stroke="#8d8a78" strokeWidth="2" d={Array.from({ length: 17 }, (_, i) => `M${-40 + i * 22} 860v-${i % 5 ? 12 : 22}`).join('')} /></g>
    <g className="tool" style={{ '--i': 3 } as React.CSSProperties}><g transform="rotate(-24 560 740)"><path fill="#e4452f" d="M300 690h620v84H300z" /><path stroke="#fff" strokeWidth="2.500" d={cm} />{Array.from({ length: 10 }, (_, i) => <text key={i} className="mark" fill="#fff" textAnchor="middle" x={312 + i * 60} y="742">{i}</text>)}<circle cx="892" cy="732" r="9" fill="#1a4fb8" /></g></g>
  </svg></div>
);
