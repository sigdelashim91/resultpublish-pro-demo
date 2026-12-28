import React, { useState } from 'react';
import { Social } from '../../types';
import { storageService } from '../../services/storage';
import { useLook } from '../look';
import { input, label } from './ui';

const FIELDS: [keyof Social, string, string][] = [['whatsapp', 'WhatsApp number', '9779800000000'], ['facebook', 'Facebook page', 'https://www.facebook.com/yourpage'], ['instagram', 'Instagram', 'https://www.instagram.com/yourname'], ['youtube', 'YouTube channel', 'https://www.youtube.com/@yourname'], ['tiktok', 'TikTok', 'https://www.tiktok.com/@yourname']];
const Links = () => {
  const { social, setSocial } = useLook(), [f, setF] = useState<Social>(social), [note, setNote] = useState<{ ok: boolean; text: string }>(), [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { const r = await storageService.saveSocial(f); setSocial(r.social); setF(r.social); setNote({ ok: true, text: 'Links saved. They are on the website now.' }); } catch (err) { setNote({ ok: false, text: (err as Error).message }); } setBusy(false); };
  return (
    <form onSubmit={save} className="max-w-xl space-y-5">
      <p className="text-gray-600">Shown in the footer of every page. Leave a box empty to hide that link. The WhatsApp number is also the link in the menu.</p>
      {FIELDS.map(([k, name, example]) => <div key={k}><label className={label} htmlFor={k}>{name}</label><input id={k} className={input} placeholder={example} inputMode={k === 'whatsapp' ? 'tel' : 'url'} value={f[k] || ''} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setNote(undefined); }} /></div>)}
      {note && <p role={note.ok ? 'status' : 'alert'} className={note.ok ? 'text-emerald-800' : 'text-red-800'}>{note.text}</p>}
      <button disabled={busy} className="h-12 px-6 rounded font-semibold btn-accent disabled:opacity-60">{busy ? 'Saving…' : 'Save links'}</button>
    </form>
  );
};
export default Links;
