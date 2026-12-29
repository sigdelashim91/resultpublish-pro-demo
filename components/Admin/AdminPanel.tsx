import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, BarChart3, Eye, EyeOff, FileSpreadsheet, GraduationCap, Home as HomeIcon, Lightbulb, Link2, LogOut, Megaphone, Palette } from '../icons';
import { AdminData } from '../../types';
import { ApiError, moveOldData, session, storageService } from '../../services/storage';
import Setup from './Setup';
import Dashboard from './Dashboard';
import ManageSchools from './ManageSchools';
import Links from './Links';
import Advertise from './Advertise';
import WebsiteLook from './WebsiteLook';
import ExcelUpload from './ExcelUpload';

const loginField = 'w-full h-14 px-4 bg-white border border-gray-500 rounded text-gray-900 placeholder:text-gray-500 outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-900 transition';

const Login = ({ onDone }: { onDone: () => void }) => {
  const [f, setF] = useState({ user: 'demo', pass: 'demo', code: '' }), [needCode, setNeedCode] = useState(false), [show, setShow] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await storageService.login(f.user, f.pass, f.code); onDone(); } catch (err) { setError((err as Error).message); if (err instanceof ApiError && err.needCode) setNeedCode(true); setBusy(false); }
  };
  return (
    <main className="admin min-h-screen bg-gray-100 text-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <Link to="/" className="inline-flex items-center gap-2 py-2 mb-3 text-gray-600 hover:text-gray-900"><ArrowLeft strokeWidth={1.5} size={18} /> Home</Link>
        <form onSubmit={submit} className="bg-white border border-gray-300 p-7 rounded space-y-4">
          <h1 className="text-2xl font-semibold mb-1">Admin login</h1>
          <p className="text-sm text-gray-600">Pre-filled with demo access (<code className="font-mono">demo</code> / <code className="font-mono">demo</code>) — click Login to try all admin features.</p>
          <input aria-label="Username" placeholder="Username" autoComplete="username" autoCapitalize="none" required value={f.user} onChange={set('user')} className={loginField} />
          <div className="relative"><input aria-label="Password" placeholder="Password" type={show ? 'text' : 'password'} autoComplete="current-password" required value={f.pass} onChange={set('pass')} className={`${loginField} pr-14`} /><button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1 top-1 h-12 w-12 flex items-center justify-center text-gray-900 hover:text-gray-900">{show ? <EyeOff strokeWidth={1.5} size={18} /> : <Eye strokeWidth={1.5} size={18} />}</button></div>
          {needCode && <div><label htmlFor="code" className="block text-sm text-red-800 mb-2">Three wrong tries. Write your security code too.</label><input id="code" type="password" inputMode="numeric" autoComplete="off" value={f.code} onChange={set('code')} className={`${loginField} text-center tracking-[0.5em]`} /></div>}
          {error && <p role="alert" className="text-red-800 text-sm font-semibold flex items-center gap-2 animate-shake"><AlertTriangle strokeWidth={1.5} size={16} className="shrink-0" /> {error}</p>}
          <button disabled={busy} className="w-full h-14 btn-accent rounded font-semibold text-lg transition-colors disabled:opacity-60">{busy ? 'Checking…' : 'Login'}</button>
        </form>
      </div>
    </main>
  );
};

const Entry = ({ onDone }: { onDone: () => void }) => {
  const [needed, setNeeded] = useState<boolean>(), [error, setError] = useState('');
  useEffect(() => { storageService.needsSetup().then((r) => setNeeded(r.needed), (e) => setError(e.message)); }, []);
  if (needed === undefined) return <p className="admin min-h-screen p-8 text-gray-600">{error || 'Loading…'}</p>;
  return needed ? <Setup onDone={onDone} onTaken={() => setNeeded(false)} /> : <Login onDone={onDone} />;
};

const VIEWS = [['DASH', 'Dashboard', BarChart3], ['SCHOOLS', 'Manage Schools', GraduationCap], ['UPLOAD', 'Upload Excel', FileSpreadsheet], ['LOOK', 'Website look', Palette], ['LINKS', 'Contact links', Link2], ['IDEAS', 'Suggestions', Lightbulb], ['ADS', 'Advertise', Megaphone]] as const;

const AdminPanel = () => {
  const [open, setOpen] = useState(!!session.get()), [view, setView] = useState<string>('DASH'), [data, setData] = useState<AdminData>(), [error, setError] = useState(''), [moved, setMoved] = useState(0);
  const load = useCallback(async () => { try { setData(await storageService.getAdmin()); setError(''); } catch (e) { setError((e as Error).message); } }, []);
  useEffect(() => { const out = () => setOpen(false); window.addEventListener('rp-logout', out); return () => window.removeEventListener('rp-logout', out); }, []);
  useEffect(() => {
    if (!open) return;
    (async () => { await load(); try { const n = await moveOldData((await storageService.getAdmin()).schools); if (n) { setMoved(n); await load(); } } catch (e) { setError(`Schools saved in this browser could not be copied: ${(e as Error).message}`); } })();
  }, [open, load]);
  useEffect(() => { document.title = 'Admin | ResultPublish Pro'; }, []);
  const leave = () => storageService.logout().then(() => { setOpen(false); setData(undefined); });
  const title = VIEWS.find(([k]) => k === view)![1];
  if (!open && !data) return <Entry onDone={() => setOpen(true)} />;
  return (<>
    {!open && <Entry onDone={() => setOpen(true)} />}
    <div hidden={!open} className="admin min-h-screen bg-white text-gray-900 md:grid md:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="bg-gray-100 md:sticky md:top-0 md:h-screen md:border-r border-gray-300 flex flex-col">
        <div className="flex items-center justify-between px-4 h-14 md:h-16">
          <span className="font-semibold text-lg flex items-center gap-2">Admin Panel</span>
          <span className="md:hidden flex"><Link to="/" aria-label="View website" className="p-3 text-gray-600"><HomeIcon strokeWidth={1.5} size={18} /></Link><button aria-label="Logout" onClick={leave} className="p-3 text-red-800"><LogOut strokeWidth={1.5} size={18} /></button></span>
        </div>
        <nav aria-label="Admin" className="flex md:flex-col gap-0.5 px-2 pb-2 md:p-3 overflow-x-auto no-scrollbar md:flex-grow">
          {VIEWS.map(([k, name, Icon]) => <button key={k} onClick={() => setView(k)} aria-current={view === k ? 'page' : undefined} className={`shrink-0 h-11 md:h-9 px-3 rounded flex items-center gap-2.5 text-sm font-medium whitespace-nowrap transition ${view === k ? 'bg-gray-300 text-gray-900 ' : 'text-gray-600 hover:bg-gray-200'}`}><Icon strokeWidth={1.5} size={18} /> {name}</button>)}
        </nav>
        <div className="hidden md:block p-3 border-t border-gray-300 text-sm">
          <Link to="/" className="h-11 px-3 rounded flex items-center gap-2.5 text-gray-600 hover:bg-gray-200"><HomeIcon strokeWidth={1.5} size={18} /> View website</Link>
          <button onClick={leave} className="w-full h-11 px-3 rounded flex items-center gap-2.5 text-red-800 hover:bg-red-500/10"><LogOut strokeWidth={1.5} size={18} /> Logout</button>
        </div>
      </aside>
      <main className="p-4 md:p-8 min-w-0 max-w-6xl w-full">
        <h1 className="text-3xl font-medium mb-6">{title}</h1>
        {error && <p role="alert" className="mb-4 p-3 rounded bg-red-50 border border-red-500/40 text-red-800 text-sm">{error}</p>}
        {moved > 0 && <p role="status" className="mb-4 p-3 rounded bg-emerald-50 border border-emerald-500/40 text-emerald-800 text-sm">{moved} {moved === 1 ? 'school' : 'schools'} saved earlier in this browser can now be seen on every phone.</p>}
        {!data ? !error && <p className="text-gray-600">Loading…</p> : view === 'DASH' ? <Dashboard data={data} go={setView} /> : view === 'SCHOOLS' ? null : view === 'UPLOAD' ? <ExcelUpload data={data} reload={load} /> : view === 'LOOK' ? <WebsiteLook /> : view === 'LINKS' ? <Links /> : view === 'ADS' ? <Advertise /> : (
          data.suggestions.length ? <ul className="space-y-3">{data.suggestions.map((s) => <li key={s.id} className="bg-white border border-gray-300 p-4 rounded"><p className="break-words">{s.message}</p><p className="text-gray-500 text-xs mt-1.5">{new Date(s.timestamp).toLocaleString()}</p></li>)}</ul> : <p className="text-gray-600 border-y border-gray-300 py-10">No suggestions yet. They come from the suggestion box on the first page.</p>
        )}
        {data && <div hidden={view !== 'SCHOOLS'}><ManageSchools data={data} reload={load} /></div>}{/* stays loaded, so a half-filled form is kept; last, so its labels never answer for another page */}
      </main>
    </div>
  </>);
};
export default AdminPanel;
