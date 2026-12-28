import React, { useEffect, useRef } from 'react';
import { STEPS, SuggestForm } from './Sections';

// School blue: the whole website is one desk. A ruler lies along its edge and a pencil draws the way down.
export const Ruler = () => <div className="desk-ruler no-print" aria-hidden="true">{Array.from({ length: 90 }, (_, i) => <span key={i} style={{ top: i * 80 }}>{i}</span>)}</div>;

const POINTS = [[300, 270], [620, 530], [940, 790]], LINE = 'M300 270 620 530 940 790 1040 871Q1066 892 1066 930V1030';

const Pencil = () => ( // the tip is at 0, 0
  <svg viewBox="0 0 190 190" aria-hidden="true"><g transform="translate(3 3) rotate(62)">
    <path fill="#2b2b30" d="M0 0 11-3.500V3.500z" /><path fill="#efd2a0" d="M10-3.500 34-11V11L10 3.500z" /><path fill="#ffc928" d="M33-11Q37-8 33-4 38 0 33 4 37 8 33 11H188V-11z" /><path fill="#e0a800" d="M36 4H188V11H33Q37 8 33 4z" /><path fill="#ffe08a" d="M36-11H188V-6.500H35z" /><path fill="#c3c8cf" d="M188-11.500H206V11.500H188z" /><path stroke="#8f959e" strokeWidth="1.500" d="M193-11V11M199-11V11" /><path fill="#e4452f" d="M206-11H219Q226-11 226-4V4Q226 11 219 11H206z" />
  </g></svg>
);

export const DeskSteps = () => {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { // the line is drawn to the middle of the screen, smoothly, and the pencil stays on its end
    const root = ref.current!, tip = root.querySelector<HTMLElement>('.pencil')!, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let line: SVGPathElement, total = 1, marks: { len: number; x: number; y: number }[] = [], at = -1, frame = 0;
    const measure = () => {
      const svg = root.querySelector<SVGSVGElement>(innerWidth > 900 ? '.desk-line' : '.desk-line-m')!, box = svg.viewBox.baseVal, w = svg.clientWidth, h = svg.clientHeight;
      line = svg.querySelector('path')!; total = line.getTotalLength(); line.style.strokeDasharray = `${total}`;
      marks = Array.from({ length: 121 }, (_, i) => { const len = total * i / 120, p = line.getPointAtLength(len); return { len, x: p.x * w / box.width, y: p.y * h / box.height }; });
    };
    const step = () => {
      frame = requestAnimationFrame(step);
      const goal = Math.max(marks[0].y, Math.min(marks[120].y, innerHeight * .6 - root.getBoundingClientRect().top));
      at = at < 0 ? marks[0].y : still ? goal : at + (goal - at) * .09;
      const i = Math.max(1, marks.findIndex((m) => m.y >= at - .01)), a = marks[i - 1], b = marks[i], t = Math.max(0, Math.min(1, (at - a.y) / (b.y - a.y || 1)));
      line.style.strokeDashoffset = `${total - (a.len + (b.len - a.len) * t)}`;
      const shake = still || Math.abs(goal - at) < 2 ? 0 : Math.sin(at / 5) * 1.6;
      tip.style.transform = `translate(${a.x + (b.x - a.x) * t}px, ${at}px) rotate(${shake}deg)`;
      root.querySelectorAll<HTMLElement>('li').forEach((li, k) => li.classList.toggle('reached', at >= (innerWidth > 900 ? POINTS[k][1] * root.clientWidth / 1440 - 4 : li.offsetTop + 26)));
    };
    measure(); const size = new ResizeObserver(measure); size.observe(root);
    const seen = new IntersectionObserver(([e]) => { cancelAnimationFrame(frame); if (e.isIntersecting) frame = requestAnimationFrame(step); }, { rootMargin: '200px' }); seen.observe(root);
    return () => { cancelAnimationFrame(frame); size.disconnect(); seen.disconnect(); };
  }, []);
  return (
    <section id="how" aria-label="How it works" className="desk-steps" ref={ref}>
      <svg className="desk-guides" viewBox="0 0 1440 1010" aria-hidden="true"><path fill="none" stroke="#fff" strokeOpacity=".42" strokeWidth="2" strokeDasharray="3 9" strokeLinecap="round" d={POINTS.map(([x, y]) => `M0 ${y}H${x - 34}`).join('')} /></svg>
      <svg className="desk-line" viewBox="0 0 1440 1010" aria-hidden="true"><path d={LINE} /></svg>
      <svg className="desk-line-m" viewBox="0 0 390 1000" preserveAspectRatio="none" aria-hidden="true"><path d="M64 150V1000" /></svg>
      <h2 className="part-title">How it works</h2>
      <ol>{STEPS.map(([name, text], i) => <li key={name} className={`plot plot-${i + 1}`}><i aria-hidden="true">{i + 1}</i><div><h3>{name}</h3><p>{text}</p></div></li>)}</ol>
      <div className="pencil" aria-hidden="true"><Pencil /></div>
    </section>
  );
};

export const DeskSuggest = () => (
  <section id="suggest" aria-label="Suggestions" className="desk-suggest">
    <div><h2 className="part-title">Something missing?</h2><p>Tell us what would make checking results easier. For a wrong mark, ask your school, because only they can change it.</p></div>
    <div className="copybook"><SuggestForm /></div>
  </section>
);
