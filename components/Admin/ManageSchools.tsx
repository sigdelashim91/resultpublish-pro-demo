import DirectoryPicker from './DirectoryPicker';
import React, { useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, Edit, Plus, Trash2, UploadCloud, X } from '../icons';
import { AdminData, ExamSummary, School } from '../../types';
import { EXAMS, firstExams, marksFor, passFor, RESULT_TYPES, SEMESTERS } from '../../shared/grading.js';
import { preparePicture } from '../../services/image';
import { storageService } from '../../services/storage';
import { CLASSES, MAX_MARKS, parseSections } from '../../shared/normalize.js';
import { Logo } from '../Public/Logo';
import { ExcelPicker, Picked, problemWith, sendResults, upTo } from './ExcelUpload';
import { Confirm, input, label, ListInput } from './ui';

const blank = (): School => ({ id: crypto.randomUUID?.() ?? `s${Date.now()}${Math.random().toString(36).slice(2)}`, name: '', district: '', address: '', phone: '', email: '', tagline: '', themeColor: '#2563eb', marksheetTemplate: 'CLASSIC', resultType: 'PERCENT', classes: [], sections: {}, optionalSubjects: {}, examTypes: firstExams('PERCENT') });
const words = (t: string) => [...new Set(t.split(',').map((x) => x.trim()).filter(Boolean))];
const panel = 'border-t border-gray-300 pt-6 pb-4';

const Picture = ({ field, name, hint, value, onChange, wide }: { field: string; name: string; hint: string; value?: string; onChange: (v?: string) => void; wide?: boolean }) => {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const choose = async (file?: File) => { if (!file) return; setBusy(true); setError(''); try { onChange(await preparePicture(file, field)); } catch (e) { setError((e as Error).message); } setBusy(false); };
  return (
    <div className="min-w-0">
      <p className={label}>{name} <span className="text-gray-500 font-normal">(optional)</span></p>
      <div className="relative">
        <label className="flex flex-col items-center justify-center h-32 rounded border-2 border-dashed border-gray-500 hover:bg-gray-50 cursor-pointer overflow-hidden focus-within:ring-2 focus-within:ring-gray-900 text-center text-sm text-gray-600">
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label={name} onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
          {value ? <span className="w-full h-full bg-white p-2 flex items-center justify-center"><img src={value} alt={`${name} preview`} className={`max-h-full max-w-full object-contain ${wide ? 'rounded' : ''}`} /></span> : <><UploadCloud strokeWidth={1.5} size={18} className="mb-1" />{busy ? 'Please wait…' : 'Upload'}</>}
        </label>
        {value && <button type="button" onClick={() => onChange(undefined)} aria-label={`Remove ${name}`} className="absolute top-1.5 right-1.5 w-9 h-9 rounded-full bg-red-700 hover:bg-red-800 text-white flex items-center justify-center shadow"><X strokeWidth={1.5} size={16} /></button>}
      </div>
      <p className={`text-xs mt-1.5 ${error ? 'text-red-800' : 'text-gray-500'}`} role={error ? 'alert' : undefined}>{error || hint}</p>
    </div>
  );
};

// Every exam of the school with its marks, so an upload only has to name the exam.
const Exams = ({ school, saved, set }: { school: School; saved: ExamSummary[]; set: (part: Partial<School>) => void }) => {
  const [name, setName] = useState(''), has = (n: string) => saved.find((e) => e.schoolId === school.id && e.exam === n);
  const mark = (n: string, part: { full?: string; pass?: string }) => {
    const old = marksFor(school, n, has(n)), full = part.full === undefined ? old.full : Number(upTo(part.full, MAX_MARKS));
    set({ examMarks: { ...school.examMarks, [n]: { full, pass: part.pass === undefined ? passFor(full, school.resultType) : Number(upTo(part.pass, full)) } } });
  };
  const add = () => { const n = name.replace(/\s+/g, ' ').trim(); if (n && !school.examTypes.some((x) => x.toLowerCase() === n.toLowerCase())) set({ examTypes: [...school.examTypes, n] }); setName(''); };
  return (
    <div className="mt-7">
      <h3 className="font-semibold">Exams and full marks</h3>
      <p className="text-sm text-gray-600 mt-1 mb-3">Choosing the exam before an upload fills in these marks. Results already saved keep the marks they were uploaded with.</p>
      <div className="grid max-w-lg grid-cols-[minmax(0,1fr)_4.25rem_4.25rem_2.5rem] sm:grid-cols-[minmax(0,1fr)_6rem_6rem_2.75rem] gap-2 text-sm text-gray-600 mb-2"><span>Exam</span><span>Full marks</span><span>Pass marks</span></div>
      <ul className="space-y-2">{school.examTypes.map((n) => { const m = marksFor(school, n, has(n)); return (
        <li key={n} className="grid max-w-lg grid-cols-[minmax(0,1fr)_4.25rem_4.25rem_2.5rem] sm:grid-cols-[minmax(0,1fr)_6rem_6rem_2.75rem] gap-2 items-center"><span className="font-medium break-words">{n}</span>
          <input inputMode="decimal" autoComplete="off" required aria-label={`Full marks of ${n}`} className={input} value={m.full || ''} onChange={(e) => mark(n, { full: e.target.value })} />
          <input inputMode="decimal" autoComplete="off" aria-label={`Pass marks of ${n}`} className={input} value={m.pass} onChange={(e) => mark(n, { pass: e.target.value })} />
          {has(n) ? <span /> : <button type="button" aria-label={`Remove ${n}`} onClick={() => set({ examTypes: school.examTypes.filter((x) => x !== n) })} className="p-3 rounded text-gray-600 hover:bg-gray-200"><X strokeWidth={1.5} size={18} /></button>}</li>); })}</ul>
      <div className="flex gap-2 mt-3 max-w-lg"><input aria-label="New exam" list="more-exams" placeholder="Add an exam, e.g. Unit Test" className={input} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <datalist id="more-exams">{[...(school.resultType === 'CGPA' ? SEMESTERS : []), ...EXAMS].filter((n) => !school.examTypes.includes(n)).map((n) => <option key={n} value={n} />)}</datalist>
        <button type="button" onClick={add} className="h-11 px-4 shrink-0 rounded border border-gray-500 font-medium hover:bg-gray-100">Add</button></div>
    </div>
  );
};

const SchoolForm = ({ start, saved, exams, isNew, onDone }: { saved: School[]; exams: ExamSummary[]; start: School; isNew: boolean; onDone: (saved?: string) => void }) => {
  const [s, setS] = useState(start), [excel, setExcel] = useState<Picked | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState('');
  const set = (part: Partial<School>) => setS((x) => ({ ...x, ...part }));
  const text = (k: 'name' | 'district' | 'address' | 'phone' | 'email' | 'tagline', name: string, placeholder: string, rest = {}) => <div><label className={label} htmlFor={k}>{name}</label><input id={k} className={input} placeholder={placeholder} value={s[k] || ''} onChange={(e) => set({ [k]: e.target.value })} {...rest} /></div>;
  // Another way to show results has another lowest pass mark, and a college has semesters
  const show = (resultType: School['resultType']) => {
    const untouched = s.examTypes.join() === firstExams(s.resultType).join() && !exams.some((e) => e.schoolId === s.id), examTypes = untouched ? firstExams(resultType) : s.examTypes;
    set({ resultType, examTypes, examMarks: Object.fromEntries(Object.entries(s.examMarks || {}).map(([n, m]) => [n, { full: m.full, pass: passFor(m.full, resultType) }])) });
  };
  const allOn = CLASSES.every((c) => s.classes.includes(c)), order = [...CLASSES, ...s.classes.filter((c) => !CLASSES.includes(c))];
  const toggle = (c: string) => set({ classes: order.filter((x) => (x === c ? !s.classes.includes(c) : s.classes.includes(x))) });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = problemWith(excel, s.resultType); if (problem) return setError(problem);
    setError(''); setBusy('Saving school…');
    try {
      await storageService.saveSchool(s);
      const sent = excel ? ` ${await sendResults(s.id, excel, (n) => setBusy(`Saving results ${Math.round(n * 100)}%`))}` : '';
      onDone(`${s.name} saved.${sent}`);
    } catch (err) { setError((err as Error).message); setBusy(''); }
  };
  return (
    <form onSubmit={save} className="space-y-5 pb-8">
      <button type="button" onClick={() => onDone()} className="flex items-center gap-2 py-2 text-gray-600 hover:text-gray-900"><ArrowLeft strokeWidth={1.5} size={18} /> All schools</button>
      <section className={panel}>
        <h2 className="text-lg font-semibold mb-4">{isNew ? 'Add school' : 'Edit school'}</h2>
        <DirectoryPicker school={s} saved={saved} isNew={isNew} set={set} />
        <div className="grid sm:grid-cols-2 gap-4">
          {text('name', 'School name', 'e.g. Himalaya Secondary School', { required: true })}{text('district', 'District', 'e.g. Kaski', { required: true })}{text('address', 'Address', 'e.g. Lakeside, Pokhara')}{text('phone', 'Phone', 'e.g. 061-4XXXXX', { inputMode: 'tel' })}{text('email', 'Email', 'info@school.edu.np', { type: 'email' })}{text('tagline', 'Motto', 'e.g. Excellence in Education')}
          <div><label className={label} htmlFor="tpl">Marksheet design</label><select id="tpl" className={input} value={s.marksheetTemplate} onChange={(e) => set({ marksheetTemplate: e.target.value as School['marksheetTemplate'] })}><option value="CLASSIC" className="text-gray-900">Classic</option><option value="MODERN" className="text-gray-900">Modern</option><option value="FORMAL" className="text-gray-900">Formal border</option><option value="CUSTOM" className="text-gray-900">Own background</option></select></div>
          <div><label className={label} htmlFor="color">Theme color</label><input id="color" type="color" className="w-full h-11 p-1 bg-white border border-gray-500 rounded cursor-pointer" value={s.themeColor} onChange={(e) => set({ themeColor: e.target.value })} /></div>
        </div>
      </section>
      <section className={panel}>
        <fieldset>
          <legend className="text-lg font-semibold mb-4">How results are shown</legend>
          <div className="grid sm:grid-cols-3 gap-3">{RESULT_TYPES.map((t) => { const on = (s.resultType || 'PERCENT') === t.id; return (
            <label key={t.id} className={`flex flex-col p-4 border rounded cursor-pointer focus-within:ring-2 focus-within:ring-gray-900 ${on ? 'border-gray-900 bg-gray-100' : 'border-gray-500 hover:bg-gray-50'}`}>
              <span className="flex items-center gap-2.5 font-semibold"><input type="radio" name="resultType" className="w-4 h-4 accent-gray-900" checked={on} onChange={() => show(t.id as School['resultType'])} /> {t.name}</span>
              <span className="text-2xl font-medium tabular-nums mt-3">{t.example}</span><span className="text-sm text-gray-600 mt-1">{t.text}</span>
            </label>); })}</div>
        </fieldset>
        <Exams school={s} saved={exams} set={set} />
      </section>
      <section className={panel}>
        <h2 className="text-lg font-semibold mb-4">Pictures</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Picture field="logoUrl" name="School logo" hint="Shown on the marksheet" value={s.logoUrl} onChange={(logoUrl) => set({ logoUrl })} />
          <Picture field="bgImageUrl" name="Background" hint="Photo of the school" wide value={s.bgImageUrl} onChange={(bgImageUrl) => set({ bgImageUrl })} />
          <Picture field="principalSignatureUrl" name="Principal sign" hint="White paper is removed" value={s.principalSignatureUrl} onChange={(principalSignatureUrl) => set({ principalSignatureUrl })} />
          <Picture field="stampUrl" name="Stamp" hint="White paper is removed" value={s.stampUrl} onChange={(stampUrl) => set({ stampUrl })} />
          {s.marksheetTemplate === 'CUSTOM' && <Picture field="customTemplateUrl" name="Marksheet background" hint="Full A4 page" wide value={s.customTemplateUrl} onChange={(customTemplateUrl) => set({ customTemplateUrl })} />}
        </div>
      </section>
      <section className={panel}>
        <div className="flex items-center justify-between mb-3"><h2 className="text-lg font-semibold">Classes</h2><button type="button" onClick={() => set({ classes: allOn ? [] : [...order] })} className="h-10 px-3 text-sm text-gray-600 hover:text-gray-900 underline underline-offset-4">{allOn ? 'Clear all' : 'Select all'}</button></div>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">{order.map((c) => <button type="button" key={c} aria-pressed={s.classes.includes(c)} onClick={() => toggle(c)} className={`h-11 rounded text-sm font-semibold border transition ${s.classes.includes(c) ? 'btn-accent border-transparent' : 'bg-white border-gray-500 text-gray-600 hover:bg-gray-100'}`}>{c}</button>)}</div>
        {s.classes.length > 0 && <>
          <p className="text-sm text-gray-600 mt-5 mb-3">Sections and optional subjects can stay empty. For sections write “A to E”, or names with commas, such as “Sun, Moon, Jupiter”.</p>
          <div className="hidden sm:grid grid-cols-[5rem_1fr_1fr] gap-3 text-sm text-gray-600 mb-2"><span>Class</span><span>Sections</span><span>Optional subjects</span></div>
          <ul className="space-y-3 sm:space-y-2 max-h-96 overflow-y-auto thin-scroll p-1 -m-1">{s.classes.map((c) => <li key={c} className="grid sm:grid-cols-[5rem_1fr_1fr] gap-2 sm:gap-3 items-center"><span className="font-semibold">{c}</span>
            <ListInput aria-label={`Sections of class ${c}`} placeholder="A to E, or Sun, Moon" value={s.sections[c] || []} parse={parseSections} onSave={(v) => set({ sections: { ...s.sections, [c]: v } })} />
            <ListInput aria-label={`Optional subjects of class ${c}`} placeholder="Optional, e.g. Opt Math" value={s.optionalSubjects[c] || []} parse={words} onSave={(v) => set({ optionalSubjects: { ...s.optionalSubjects, [c]: v } })} /></li>)}</ul></>}
      </section>
      <section className={panel}><h2 className="text-lg font-semibold mb-4">Results from Excel <span className="text-gray-500 font-normal text-base">(optional)</span></h2><ExcelPicker value={excel} onChange={setExcel} school={s} exams={exams} /></section>
      {error && <p role="alert" className="p-3 rounded bg-red-50 border border-red-500/40 text-red-800 text-sm flex gap-2"><AlertTriangle strokeWidth={1.5} size={18} className="shrink-0" />{error}</p>}
      <button disabled={!!busy} className="w-full sm:w-auto h-12 px-8 rounded btn-accent font-semibold disabled:opacity-60">{busy || 'Save school'}</button>
    </form>
  );
};

const ManageSchools = ({ data, reload }: { data: AdminData; reload: () => Promise<void> }) => {
  const [edit, setEdit] = useState<{ school: School; isNew: boolean } | null>(null), [remove, setRemove] = useState<School | null>(null), [note, setNote] = useState('');
  if (edit) return <SchoolForm saved={data.schools} exams={data.exams} key={edit.school.id} start={edit.school} isNew={edit.isNew} onDone={async (saved) => { await reload(); setNote(saved || ''); setEdit(null); window.scrollTo(0, 0); }} />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3"><p className="text-gray-600 text-sm">{data.schools.length} {data.schools.length === 1 ? 'school' : 'schools'}</p><button onClick={() => { setNote(''); setEdit({ school: blank(), isNew: true }); }} className="h-11 px-4 rounded btn-accent font-semibold flex items-center gap-2"><Plus strokeWidth={1.5} size={18} /> Add school</button></div>
      {note && <p role="status" className="p-3 rounded bg-emerald-50 border border-emerald-500/40 text-emerald-800 text-sm flex gap-2"><Check strokeWidth={1.5} size={18} className="shrink-0" />{note}</p>}
      {data.schools.length ? <ul className="border-t border-gray-300 divide-y divide-gray-200">{data.schools.map((s) => (
        <li key={s.id} className="p-3 md:px-4 flex items-center gap-3"><Logo school={s} className="w-11 h-11 rounded shrink-0 text-sm" />
          <div className="min-w-0 flex-grow"><p className="font-semibold truncate">{s.name}</p><p className="text-sm text-gray-600 truncate">{s.district}, {(s.students || 0).toLocaleString('en-IN')} results</p></div>
          <span className={`hidden sm:block text-sm ${s.students ? 'text-emerald-800' : 'text-gray-500'}`}>{s.students ? 'Published' : 'Not published'}</span>
          <button onClick={() => { setNote(''); setEdit({ school: s, isNew: false }); }} aria-label={`Edit ${s.name}`} className="p-3 rounded text-gray-600 hover:bg-gray-200"><Edit strokeWidth={1.5} size={18} /></button>
          <button onClick={() => setRemove(s)} aria-label={`Delete ${s.name}`} className="p-3 rounded text-red-800 hover:bg-red-500/10"><Trash2 strokeWidth={1.5} size={18} /></button></li>))}</ul>
        : <p className="border-y border-gray-300 py-10 text-gray-600">No schools yet. Press “Add school” to start.</p>}
      {remove && <Confirm title={`Delete ${remove.name}?`} text="The school and all its results will be removed from the website. This cannot be undone." yes="Delete school" onNo={() => setRemove(null)} onYes={async () => { await storageService.deleteSchool(remove.id); setRemove(null); setNote(''); await reload(); }} />}
    </div>
  );
};
export default ManageSchools;
