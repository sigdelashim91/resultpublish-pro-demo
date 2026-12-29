import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { Menu, X } from '../icons';
import { BrandIcon } from './brands';
import { useLook } from '../look';
import { Social } from '../../types';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Changes the page inside a view transition, so the header stays still while the content crosses over. Older browsers just change.
export function withTransition(change: () => void | Promise<void>) {
  const doc = document as Document & { startViewTransition?: (f: () => void | Promise<void>) => { ready: Promise<void> } };
  if (doc.startViewTransition && !calm() && !document.hidden) doc.startViewTransition(change).ready.catch(() => {}); else change(); // a quick second click skips the animation, which is no fault
}
let arrived: (() => void) | undefined;
export function useMove() {
  const navigate = useNavigate(), { pathname } = useLocation();
  return (to: string) => {
    if (to.startsWith('/#') && pathname === '/') {
      document.getElementById(to.slice(2))?.scrollIntoView({ behavior: calm() ? 'instant' : 'smooth' });
      return navigate(to);
    }
    if (to.split('#')[0] === pathname) return navigate(to); // same page: smooth scroll, no page change
    withTransition(() => new Promise<void>((done) => { arrived = done; setTimeout(done, 400); navigate(to); }));
  };
}
export const A = ({ to, onClick, ...rest }: { to: string; onClick?: () => void } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'onClick' | 'href'>) => {
  const move = useMove();
  return <Link to={to} {...rest} onClick={(e) => { onClick?.(); if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); move(to); }} />;
};

// A new page starts at the top, a #link glides to its section, and Back returns to where you were.
export const ScrollKeeper = () => {
  const { pathname, hash, key } = useLocation(), type = useNavigationType(), last = useRef(pathname);
  useLayoutEffect(() => {
    const samePage = last.current === pathname; last.current = pathname;
    if (hash) requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: samePage && !calm() ? 'smooth' : 'instant' }));
    else if (type !== 'POP') window.scrollTo({ top: 0, behavior: samePage && !calm() ? 'smooth' : 'instant' });
    arrived?.(); arrived = undefined;
  }, [pathname, hash, key, type]);
  return null;
};

// Drawings that move are paused while they are off the screen.
export function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  useEffect(() => { if (!ref.current) return; const el = ref.current, o = new IntersectionObserver(([e]) => el.classList.toggle('paused', !e.isIntersecting)); o.observe(el); return () => o.disconnect(); }, []);
  return ref;
}

export const whatsapp = (n: string) => `https://wa.me/${n}`;
const LINKS = [['whatsapp', 'WhatsApp'], ['facebook', 'Facebook'], ['instagram', 'Instagram'], ['youtube', 'YouTube'], ['tiktok', 'TikTok']] as const;
export const SocialLinks = () => {
  const { social } = useLook(), shown = LINKS.filter(([k]) => social[k as keyof Social]);
  if (!shown.length) return null;
  return <ul className="social">{shown.map(([k, name]) => { const v = social[k as keyof Social]!; return <li key={k}><a href={k === 'whatsapp' ? whatsapp(v) : v} target="_blank" rel="noopener"><BrandIcon name={k} /><span>{name}</span></a></li>; })}</ul>;
};

const PAGES = [['/#how', 'How it works'], ['/#suggest', 'Suggestions']] as const;
export const TopBar = () => {
  const { social, look } = useLook(), { pathname } = useLocation(), [over, setOver] = useState('top'), [open, setOpen] = useState(false), [section, setSection] = useState('');
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { // on the first page, mark the section being read
    if (pathname !== '/') return setSection('');
    const seen = new Set<string>(), o = new IntersectionObserver((list) => { list.forEach((e) => (e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id))); setSection([...seen].pop() || ''); }, { rootMargin: '-45% 0px -50% 0px' });
    ['how', 'suggest'].forEach((id) => { const el = document.getElementById(id); if (el) o.observe(el); });
    return () => o.disconnect();
  }, [pathname]);
  useEffect(() => { // Hills: the menu has no colour of its own, it takes that of the sky or the ground behind it
    if (look !== 'hills') return;
    let frame = 0;
    const check = () => { frame = 0; const sky = document.querySelector('.stage')?.getBoundingClientRect().bottom ?? 0; setOver(scrollY < 12 ? 'top' : sky > 110 ? 'sky' : 'ground'); }, ask = () => { frame ||= requestAnimationFrame(check); };
    check(); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', ask); removeEventListener('resize', ask); };
  }, [look, pathname]);
  const current = (to: string) => (section && to.endsWith(`#${section}`)) || undefined;
  return (
    <header className={`bar no-print over-${open && over === 'top' ? 'sky' : over}`} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      <a href="#main" className="skip" onClick={(e) => { e.preventDefault(); const m = document.getElementById('main'); m?.focus(); m?.scrollIntoView(); }}>Skip to content</a>
      <div className="bar-in">
        <A to="/" className="wordmark">ResultPublish Pro</A>
        <button className="menu-btn" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? <X size={22} strokeWidth={1.75} /> : <Menu size={22} strokeWidth={1.75} />}<span className="sr-only">Menu</span></button>
        <nav id="menu" aria-label="Main" className={open ? 'open' : ''}>
          {PAGES.map(([to, name]) => <A key={to} to={to} className="bar-link" aria-current={current(to) ? 'page' : undefined} onClick={() => setOpen(false)}>{name}</A>)}
          {social.whatsapp && <a className="bar-help" href={whatsapp(social.whatsapp)} target="_blank" rel="noopener"><BrandIcon name="whatsapp" size={18} /> WhatsApp</a>}
        </nav>
      </div>
    </header>
  );
};
