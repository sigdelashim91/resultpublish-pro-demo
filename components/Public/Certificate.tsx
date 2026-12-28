import React, { useEffect, useRef, useState } from 'react';
import { Stamp } from './Art';
import { STEPS, SuggestForm } from './Sections';

// Ink and stamp: the whole website is one long printed certificate, filled in by hand.
const WRITTEN = ['Pokhara', '10 A,  roll 14,  2067-04-12', 'Aarati Gurung.pdf'], DIGITS = ['१', '२', '३'];

const Pen = () => ( // the tip is at 0, 0
  <svg className="pen-tool" viewBox="0 0 170 170" aria-hidden="true"><g transform="translate(4 4) rotate(58)">
    <path fill="#8d949c" d="M0 0 13-4.500 13 4.500z" /><path fill="#c9ced3" d="M12-5 34-9V9L12 5z" /><path fill="#eaf0f4" d="M33-9.500H142V9.500H33z" /><path fill="#20409a" d="M40-3.500H138V3.500H40z" /><path fill="#fff" fillOpacity=".7" d="M33-9.500H142V-6.500H33z" /><path fill="#173079" d="M142-10.500H196Q203-10.500 203-4V4Q203 10.500 196 10.500H142z" /><path fill="#2c52b8" d="M150-15H198Q202-15 202-12.500T198-10H150z" />
  </g></svg>
);

export const InkSteps = () => {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { // each answer is written when its line comes into view, one after another
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = ref.current!, words = [...root.querySelectorAll<HTMLElement>('.written')], pen = root.querySelector<HTMLElement>('.pen-hold')!;
    let gone = false; const watching: IntersectionObserver[] = [];
    words.forEach((w) => { w.style.clipPath = 'inset(-20% 100% -20% 0)'; });
    const visible = (el: Element) => new Promise<void>((ok) => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); ok(); } }, { rootMargin: '0px 0px -22% 0px' }); o.observe(el); watching.push(o); });
    const place = (w: HTMLElement) => { const a = w.getBoundingClientRect(), b = root.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top + a.height * .7, w: a.width }; };
    (async () => {
      let from = place(words[0]); pen.style.transform = `translate(${from.x + 40}px, ${from.y - 26}px)`;
      for (const w of words) {
        await visible(w); if (gone) return;
        const p = place(w), n = Math.max(6, (w.textContent || '').length * 2), time = n * 42, now = getComputedStyle(pen).transform;
        await pen.animate([{ transform: now }, { transform: `translate(${p.x}px, ${p.y}px)` }], { duration: 420, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }).finished; if (gone) return;
        w.animate([{ clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% -4% -20% 0)' }], { duration: time, fill: 'forwards' });
        await pen.animate(Array.from({ length: n + 1 }, (_, i) => ({ transform: `translate(${p.x + p.w * i / n}px, ${p.y - (i % 2 ? 11 : 0) - (i % 5 === 3 ? 5 : 0)}px)` })), { duration: time, fill: 'forwards' }).finished; if (gone) return;
        pen.animate([{ transform: `translate(${p.x + p.w}px, ${p.y}px)` }, { transform: `translate(${p.x + p.w + 26}px, ${p.y - 16}px)` }], { duration: 260, fill: 'forwards', easing: 'ease-out' });
      }
    })().catch(() => {});
    return () => { gone = true; watching.forEach((o) => o.disconnect()); };
  }, []);
  return (
    <section id="how" aria-label="How it works" className="ink-steps" ref={ref}>
      <h2 className="part-title">How it works</h2>
      <ol>{STEPS.map(([name, text], i) => <li key={name}><span className="ink-no" aria-hidden="true">{DIGITS[i]}</span><div><h3>{name}</h3><p>{text}</p></div><p className="ink-line" aria-hidden="true"><span className="written">{WRITTEN[i]}</span></p></li>)}</ol>
      <div className="pen-hold" aria-hidden="true"><Pen /></div>
    </section>
  );
};

export const InkSuggest = () => {
  const [sent, setSent] = useState(false);
  return (
    <section id="suggest" aria-label="Suggestions" className="ink-suggest">
      <div><h2 className="part-title">Something missing?</h2><p>Tell us what would make checking results easier. For a wrong mark, ask your school, because only they can change it.</p></div>
      <div className="relative"><SuggestForm onSent={setSent} />{sent && <Stamp className="received" ne="प्राप्त" en="RECEIVED" />}</div>
    </section>
  );
};
