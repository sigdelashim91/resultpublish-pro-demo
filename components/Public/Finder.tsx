import React, { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { School } from '../../types';
import { storageService } from '../../services/storage';
import { Logo, placeOf } from './Logo';
import { useMove } from './nav';

// Finds a school from what is typed. The website never shows the full list.
const Finder = () => {
  const [text, setText] = useState(''), [found, setFound] = useState<School[]>(), [error, setError] = useState(''), [open, setOpen] = useState(false), [at, setAt] = useState(0), id = useId(), move = useMove(), box = useRef<HTMLInputElement>(null);
  const typed = text.trim(), enough = typed.replace(/\s/g, '').length >= 3;
  useEffect(() => {
    if (!enough) return setFound(undefined);
    let old = false; const t = setTimeout(() => storageService.searchSchools(typed).then((r) => { if (!old) { setFound(r); setAt(0); setError(''); } }, (e) => { if (!old) { setFound([]); setError(e.message); } }), 180);
    return () => { old = true; clearTimeout(t); };
  }, [typed, enough]);
  const list = (enough && found) || [], shown = open && list.length > 0;
  const go = (s: School) => {
    setOpen(false);
    return move(`/school/${s.id}`);
  };
  useEffect(() => {
    if (!shown) return;
    const item = document.getElementById(id + at);
    const listBox = item?.parentElement;
    if (item && listBox) {
      if (item.offsetTop < listBox.scrollTop) listBox.scrollTop = item.offsetTop;
      if (item.offsetTop + item.offsetHeight > listBox.scrollTop + listBox.clientHeight)
        listBox.scrollTop = item.offsetTop + item.offsetHeight - listBox.clientHeight;
    }
  }, [at, shown, id]);
  const gone = useLocation().state?.gone;
  const note = !typed && gone ? 'That school is no longer on this site. Search for it again.' : !open || !typed ? '' : !enough ? 'Keep typing, at least 3 letters' : error || (found && !found.length ? 'No school found. Check the spelling, or try the town.' : '');
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') setOpen(false);
    else if (list.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); setOpen(true); setAt((at + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length); }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (shown && list[at]) return go(list[at]);
    setOpen(true); box.current?.focus();
    if (enough && !found) { const only = await storageService.searchSchools(typed).catch(() => []); if (only.length === 1) go(only[0]); } // Enter was faster than the list
  };
  return (
    <form className="finder" role="search" onSubmit={submit} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label htmlFor={id} className="field-label">Which school?</label>
      <div className="finder-row">
        <input ref={box} id={id} className="field" placeholder="School, town or code" role="combobox" aria-expanded={shown} aria-controls={`${id}l`} aria-describedby={`${id}n`} aria-autocomplete="list" aria-activedescendant={shown ? `${id}${at}` : undefined} autoComplete="off" value={text} onChange={(e) => { if (e.target.value.trim() !== typed) setFound(undefined); setAt(0); setError(''); setText(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={keys} />
        <button className="btn btn-big">Find</button>
      </div>
      <div id={`${id}l`} role="listbox" aria-label="Schools" className="found" style={{ top: 'auto', marginTop: 4, maxHeight: 'min(45vh, 360px)', overflowY: 'auto' }} hidden={!shown}>
          {list.map((s, i) => <div key={s.id} id={`${id}${i}`} role="option" aria-selected={i === at} className="option" onPointerDown={(e) => e.preventDefault()} onClick={() => go(s)} onPointerMove={(e) => { if (e.pointerType === "mouse") setAt(i); }}><span className="flex items-center gap-3">
            <Logo school={s} className="w-10 h-10 rounded shrink-0 text-sm" />
            <span>{s.name}<small className="block muted">{placeOf(s)}{s.directoryOnly && <>{/^\d+$/.test(s.directoryId || '') && `, code ${s.directoryId}`}<br />No results here yet</>}</small></span>
          </span></div>)}
      </div>
      <p id={`${id}n`} role="status" className="finder-note">{note}</p>
    </form>
  );
};
export default Finder;
