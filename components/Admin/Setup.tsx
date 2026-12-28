import React, { useState } from 'react';
import { AlertTriangle } from '../icons';
import { ApiError, storageService } from '../../services/storage';
import { input, label } from './ui';

// The first start: the owner makes the admin login here. Nothing is built in.
const Setup = ({ onDone, onTaken }: { onDone: () => void; onTaken: () => void }) => {
  const [f, setF] = useState({ key: '', user: '', pass: '', again: '', code: '' }), [show, setShow] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.pass.trim() !== f.again.trim()) return setError('The two passwords are not the same.');
    setBusy(true); setError('');
    try { await storageService.setup({ key: f.key, user: f.user, pass: f.pass, code: f.code }); onDone(); }
    catch (err) { if (err instanceof ApiError && err.status === 409) return onTaken(); setError((err as Error).message); setBusy(false); }
  };
  const box = (k: keyof typeof f, name: string, hint: string, rest: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div><label className={label} htmlFor={k}>{name}</label><input id={k} required aria-describedby={hint ? `${k}-hint` : undefined} className={input} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...rest} />
      {hint && <p id={`${k}-hint`} className="text-sm text-gray-500 mt-1.5">{hint}</p>}</div>);
  return (
    <main className="admin min-h-screen bg-gray-100 text-gray-900 flex items-center justify-center p-4 py-10">
      <form onSubmit={submit} className="w-full max-w-md bg-white border border-gray-300 rounded p-7 space-y-5">
        <div><h1 className="text-2xl font-semibold">Make your admin login</h1><p className="text-gray-600 mt-1">You only do this once. Write these down somewhere safe.</p></div>
        {box('key', 'Setup code', 'Shown in the window where the site was started', { autoComplete: 'off', autoCapitalize: 'characters', spellCheck: false })}
        {box('user', 'Username', '', { autoComplete: 'username', autoCapitalize: 'none', minLength: 3, maxLength: 40 })}
        {box('pass', 'Password', 'At least 10 characters', { autoComplete: 'new-password', type: show ? 'text' : 'password', minLength: 10 })}
        {box('again', 'Password again', '', { autoComplete: 'new-password', type: show ? 'text' : 'password' })}
        <label className="flex items-center gap-2 min-h-[44px] -my-2 w-fit"><input type="checkbox" className="w-5 h-5" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords</label>
        {box('code', 'Security code', '6 to 12 digits. The site asks for it after three wrong passwords.', { autoComplete: 'off', inputMode: 'numeric', pattern: '[0-9]{6,12}', title: '6 to 12 digits' })}
        {error && <p role="alert" className="text-red-800 text-sm flex gap-2"><AlertTriangle strokeWidth={1.5} size={18} className="shrink-0" />{error}</p>}
        <button disabled={busy} className="w-full h-12 rounded font-semibold btn-accent disabled:opacity-60">{busy ? 'Saving…' : 'Save login'}</button>
      </form>
    </main>
  );
};
export default Setup;
