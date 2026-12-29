import React, { useEffect, useRef } from 'react';
import { GROUND, PATH } from './hills';
import Child, { CHILDREN } from './Child';
import { A, SocialLinks } from './nav';
import { BuildKaya } from './brands';
import { STEPS, SuggestForm } from './Sections';

// Hills only: everything under the school is one piece of ground. The path from the school door leads past the three steps to the suggestion box.
const art = (group: string) => GROUND.filter(([g]) => g === group).map(([, fill, d, edge], i) => { const [stroke, width] = edge.split(' '); return <path key={i} fill={fill} d={d} stroke={stroke || undefined} strokeWidth={width} strokeLinecap="round" />; });

const Post = ({ n }: { n: string }) => (
  <svg className="post" viewBox="0 0 92 112" aria-hidden="true">
    <ellipse cx="47" cy="107" rx="22" ry="4" fill="#173d2a" /><path fill="#6d4a30" d="M41 34 52 33 53 107 42 108z" /><path fill="#835b3c" d="M41 34 46 33.500 47 107.500 42 108z" />
    <path fill="#a8703f" d="M5 13 70 8 88 29 72 51 7 54 4 33z" /><path fill="#bd8450" d="M5 13 70 8 74 13 6 19z" /><path fill="none" stroke="#7d5029" strokeWidth="1.500" strokeLinecap="round" d="M14 26q18-3 30-1M52 42q10 2 18-2M12 45q9 2 17 0" />
    <circle cx="46.500" cy="15" r="2" fill="#4c3220" /><circle cx="47" cy="47" r="2" fill="#4c3220" /><text x="40" y="43" textAnchor="middle" fill="#fff8e6" fontSize="35" fontWeight="600">{n}</text>
  </svg>
);

const Box = ({ sent }: { sent: boolean }) => (
  <svg className={`box ${sent ? 'sent-box' : ''}`} viewBox="0 0 480 500" aria-hidden="true">
    <path fill="#215038" d="M179-2C179 90 176 190 150 320 118 452 374 462 340 322 312 200 311 90 311-2z" /><path fill="#cfae6e" d="M174-2C174 90 170 190 144 312 116 440 366 450 332 312 306 190 306 90 306-2z" />
    <g transform="translate(0 48)">
    <ellipse cx="240" cy="352" rx="70" ry="13" fill="#a88a50" /><path fill="#6d4a30" d="M222 236 258 236 260 350 220 351z" /><path fill="#835b3c" d="M222 236 238 236 237 350 220 351z" />
    <path className="letter" fill="#fffdf4" stroke="#d8cfb4" strokeWidth="1.500" d="M196 56 284 53 286 112 198 115z" />
    <path fill="#a8703f" d="M124 108 357 103 360 248 127 252z" /><path fill="#95602f" d="M126 180 358 176 360 248 127 252z" /><path fill="none" stroke="#7d5029" strokeWidth="2" strokeLinecap="round" d="M126 179 358 175M144 134q30-5 52-1M286 150q28 4 56-1M146 222q34 5 60 0M272 236q30-4 66 1" />
    <path fill="#8a3a26" d="M108 110 136 74 346 70 375 104z" /><path fill="#a24a31" d="M108 110 136 74 346 70 351 76 140 81 117 110z" /><path fill="#2b1a10" d="M188 88 294 86 294 95 188 97z" />
    <text x="242" y="172" textAnchor="middle" fill="#fff8e6" fontSize="38" fontWeight="600">सुझाव पेटिका</text>
    <path fill="none" stroke="#c9ccc6" strokeWidth="4" d="M234 208v-8a8 8 0 0 1 16 0v8" /><path fill="#d8a531" d="M229 207h26l1 20h-28z" /><circle cx="242" cy="216" r="2.600" fill="#3a2a22" /></g>
  </svg>
);

// The child keeps to the middle of the screen as the page moves, walks at a real pace and stands still when the page does.
const Walker = () => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!, ground = el.parentElement!, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const part = (s: string) => [...el.querySelectorAll<SVGGElement>(s)], [farT, nearT] = part('.thigh'), [farS, nearS] = part('.shin'), [farA, nearA] = part('.arm'), [farF, nearF] = part('.fore'), bobs = part('.bob'), body = el.querySelector<SVGGElement>('.turn')!;
    let pts: number[][] = [], at = -1, amp = 0, phase = 0, side = 1, last = 0, frame = 0;
    const measure = () => { // the same path on a wide screen; on a phone it runs down the left side
      const w = ground.clientWidth, h = ground.clientHeight, wide = innerWidth > 900;
      pts = wide ? PATH.map(([x, y]) => [x * w / 1440, y * w / 1440]) : Array.from({ length: 60 }, (_, i) => { const line = ground.querySelector<SVGPathElement>('.ground-path path')!, p = line.getPointAtLength(line.getTotalLength() * i / 59); return [p.x * w / 390, p.y * h / 1000]; });
    };
    const pose = () => {
      const c = Math.cos(phase * 6.283), s = Math.sin(phase * 6.283), mix = (rest: number, go: number) => `rotate(${(rest + (go - rest) * amp).toFixed(1)}deg)`, knee = (v: number) => 5 + 50 * Math.max(0, v) ** 1.5;
      nearT.style.transform = mix(5, -1.5 - 25 * c); farT.style.transform = mix(-9, -1.5 + 25 * c); nearS.style.transform = mix(0, knee(-s)); farS.style.transform = mix(0, knee(s));
      nearA.style.transform = mix(5, 24 * c); farA.style.transform = mix(-6, -24 * c); nearF.style.transform = mix(-8, -22 + 12 * c); farF.style.transform = mix(-8, -22 - 12 * c);
      bobs.forEach((b) => { b.style.transform = `translateY(${(1.8 * Math.cos(phase * 12.566) * amp).toFixed(1)}px)`; }); body.style.transform = `scaleX(${side})`;
    };
    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const dt = Math.min(50, now - last || 16); last = now;
      const goal = Math.max(0, Math.min(pts[pts.length - 1][1] * .985, innerHeight * .62 - ground.getBoundingClientRect().top));
      if (at < 0 || Math.abs(goal - at) > innerHeight * 1.2) at = goal;
      const gap = goal - at, move = Math.sign(gap) * Math.min(Math.abs(gap) * .06, .3) * dt / 16 * (still ? 0 : 1) * (Math.abs(gap) < 1.5 ? 0 : 12), y = still ? goal : at + (Math.abs(move) > Math.abs(gap) ? gap : move);
      let i = pts.findIndex((p) => p[1] >= y); if (i < 1) i = 1;
      const [a, b] = [pts[i - 1], pts[i]], t = (y - a[1]) / (b[1] - a[1] || 1), x = a[0] + (b[0] - a[0]) * t, slope = Math.hypot(b[0] - a[0], b[1] - a[1]) / (b[1] - a[1] || 1), went = Math.abs(y - at) * slope;
      const lean = (b[0] - a[0]) * Math.sign(y - at); if (went > .3 && Math.abs(lean) > 1.2) side = lean > 0 ? 1 : -1;
      amp += ((went > .3 ? 1 : 0) - amp) * .14; const size = .8 + .45 * y / pts[pts.length - 1][1]; phase = (phase + went / (118 * size * el.clientWidth / 92)) % 1; at = y;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -98%) scale(${size.toFixed(3)})`; pose();
    };
    measure(); const size = new ResizeObserver(measure); size.observe(ground);
    const seen = new IntersectionObserver(([e]) => { cancelAnimationFrame(frame); if (e.isIntersecting) frame = requestAnimationFrame(step); }); seen.observe(ground);
    return () => { cancelAnimationFrame(frame); size.disconnect(); seen.disconnect(); };
  }, []);
  return <div ref={ref} className="walker" aria-hidden="true"><svg viewBox="-46 -212 92 216"><g className="turn"><Child look={{ ...CHILDREN[1], shirt: '#a9cbe8', bag: '#3b6fb0', ribbon: '#f0b429' }} /></g></svg></div>;
};

const DIGITS = ['१', '२', '३'];
export const GroundSteps = () => (
  <section id="how" aria-label="How it works" className="ground">
    <svg className="ground-art" viewBox="0 0 1440 1010" aria-hidden="true">{art('ground')}<g className="goat">{art('goat')}</g></svg>
    <svg className="ground-path" viewBox="0 0 390 1000" preserveAspectRatio="none" aria-hidden="true"><path d="M152-10C160 34 150 60 116 88 70 126 46 160 44 220 34 310 56 420 42 540 32 660 40 800 66 890 68 930 66 970 66 1010" /></svg>
    <h2 className="ground-title">How it works</h2>
    <ol>{STEPS.map(([name, text], i) => <li key={name} className={`stop stop-${i + 1}`}><Post n={DIGITS[i]} /><div><h3>{name}</h3><p>{text}</p></div></li>)}</ol>
    <Walker />
  </section>
);

export const GroundSuggest = () => {
  const [sent, setSent] = React.useState(false);
  return (
    <section id="suggest" aria-label="Suggestions" className="ground-suggest">
      <Box sent={sent} />
      <div className="ground-form"><h2 className="ground-title">Something missing?</h2><p>Tell us what would make checking results easier. For a wrong mark, ask your school, because only they can change it.</p><SuggestForm onSent={setSent} /></div>
    </section>
  );
};

export const GroundFoot = () => (
  <footer className="ground-foot no-print">
    <svg viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true"><path fill="#173d2a" d="M0 46C130 12 270 8 420 26 600 48 760 62 930 40 1120 14 1290 20 1440 52V81H0z" /></svg>
    <div><div className="foot-links"><ul className="foot-pages"><li><A to="/">Home</A></li><li><A to="/#how">How it works</A></li><li><A to="/#suggest">Send a suggestion</A></li><li><A to="/privacy">Privacy policy</A></li><li><A to="/terms">Terms of use</A></li><li><A to="/admin">Admin</A></li></ul><SocialLinks /></div>
      <p>Schools publish these results themselves. If a mark looks wrong, ask the school office.</p><p>© {new Date().getFullYear()} ResultPublish Pro, <span className="whitespace-nowrap">made by <BuildKaya /></span></p></div>
  </footer>
);
