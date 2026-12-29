import React, { createContext, useContext, useEffect, useState } from 'react';
import { Look, Social } from '../types';
import { storageService } from '../services/storage';

// The three designs of the public website. The admin panel chooses one; adding ?look=ink to an address only previews it.
export const LOOKS: { id: Look; name: string; text: string; bar: string; fonts: string }[] = [
  { id: 'hills', name: 'Hills', text: 'A school under Machhapuchhre on result day', bar: '#f3b93a', fonts: 'Anek+Devanagari:wght@400;500;600' },
  { id: 'ink', name: 'Ink and stamp', text: 'A printed marksheet filled in by hand with a blue pen', bar: '#dbe7d3', fonts: 'Khand:wght@500;600&family=Mukta:wght@400;500;600&family=Kalam:wght@400;700' },
  { id: 'blue', name: 'School blue', text: 'Everything from a school geometry box', bar: '#1a4fb8', fonts: 'Baloo+2:wght@500;600;700&family=Mukta:wght@400;500;600' },
];
const known = (v: string | null): Look | undefined => LOOKS.find((l) => l.id === v)?.id;
const KEY = 'rp_look';
const remembered = () => { try { return known(localStorage.getItem(KEY)); } catch { return undefined; } };

function dress(look: Look) {
  const l = LOOKS.find((x) => x.id === look)!, id = `fonts-${look}`;
  document.documentElement.dataset.look = look;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', l.bar);
  // Only the fonts of this look are downloaded
  if (!document.getElementById(id)) document.head.append(Object.assign(document.createElement('link'), { id, rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${l.fonts}&display=swap` }));
}

const Context = createContext<{ look: Look; setLook: (l: Look) => void; social: Social; setSocial: (s: Social) => void }>({ look: 'hills', setLook: () => {}, social: {}, setSocial: () => {} });
export const useLook = () => useContext(Context);

export const LookProvider = ({ children }: { children: React.ReactNode }) => {
  const [preview] = useState(() => known(new URLSearchParams(location.search).get('look')));
  const [look, set] = useState<Look | undefined>(() => preview || remembered());
  const [social, setSocial] = useState<Social>({});
  const setLook = (l: Look) => { try { localStorage.setItem(KEY, l); } catch { /* blocked or full: only this visit */ } set(l); };
  useEffect(() => { storageService.getLook().then((r) => { setSocial(r.social); if (!preview) setLook(known(r.look) || 'hills'); }, () => set((l) => l || 'hills')); }, [preview]);
  React.useLayoutEffect(() => { if (look) dress(look); }, [look]);
  return look ? <Context.Provider value={{ look, setLook, social, setSocial }}>{children}</Context.Provider> : null; // a first visit waits for one small request instead of flashing the wrong design
};
