import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, FileSpreadsheet, Trash2, UploadCloud, X } from '../icons';
import { AdminData, ExamSummary, ResultType, School } from '../../types';
import { EXAMS, LEAST_PASS, marksFor, SEMESTERS } from '../../shared/grading.js';
import { MAX_MARKS } from '../../shared/normalize.js';
import { ParsedExcel, readExcel } from '../../services/excel';
import { storageService } from '../../services/storage';
import { Confirm, input, label } from './ui';

export interface Picked { file: File; data: ParsedExcel; exam: string; full: string; pass: string; replace?: boolean; }

const studentsIn = (d: ParsedExcel) => `${d.rows.length.toLocaleString('en-IN')} ${d.rows.length === 1 ? 'student' : 'students'}`;
export async function sendResults(schoolId: string, p: Picked, onProgress?: (n: number) => void) {
  const total = await storageService.saveResults({ schoolId, exam: p.exam.trim(), full: Number(p.full), pass: Number(p.pass), rows: p.data.rows, replace: p.replace }, onProgress);
  return [`${studentsIn(p.data)} saved.`, total > p.data.rows.length && `${p.exam.trim()} now has ${total.toLocaleString('en-IN')} students, because those from earlier uploads stay. To keep only this file, upload it again and tick “Remove them”.`, 'You can now search them on the website.'].filter(Boolean).join(' ');
}
const leastPass = (full: string, type: ResultType = 'PERCENT') => Math.ceil(Number(full) * LEAST_PASS[type]) / 100;
export const problemWith = (p: Picked | null, type?: ResultType) => !p ? '' : p.data.unreadable.length ? `These marks cannot be read: ${p.data.unreadable.slice(0, 5).join(', ')}${p.data.unreadable.length > 5 ? ` and ${p.data.unreadable.length - 5} more` : ''}. Correct them in Excel, then choose the file again.` : p.data.clashes.length ? `Two students have the same roll number. ${p.data.clashes.slice(0, 3).join('; ')}${p.data.clashes.length > 3 ? `; and ${p.data.clashes.length - 3} more` : ''}. If they are in different sections, write the section of each student in a Section column. Then choose the file again.` : !p.exam.trim() ? 'Please choose the exam for this Excel file.' : !(Number(p.full) > 0 && Number(p.full) <= MAX_MARKS) ? `Full marks must be between 1 and ${MAX_MARKS}.` : p.pass === '' || !(Number(p.pass) >= 0 && Number(p.pass) <= Number(p.full)) ? 'Pass marks must be between 0 and the full marks.' : Number(p.pass) < leastPass(p.full, type) ? `This school shows ${type} results, where a student needs at least ${LEAST_PASS[type!]}% to pass. Pass marks must be ${leastPass(p.full, type)} or more.` : p.data.outOf.some((n) => n !== Number(p.full)) ? `The file has marks out of ${p.data.outOf.join(' and ')}, but the full marks here are ${p.full}.` : p.data.highest > Number(p.full) ? `The file has a mark of ${p.data.highest}, above the full marks of ${p.full}. Choose the right exam, or change its full marks.` : '';

// A mark: digits only, and never past its limit. Not a number box, because scrolling over one changes it.
export const upTo = (v: string, max: number) => { const n = v.replace(/[^\d.]/g, ''); return Number(n) > max ? String(max) : n; };
const warnings = (d: ParsedExcel) => [
  d.noDob > 0 && `No readable date of birth, so they cannot open their result. Students: ${d.noDob}.`,
  d.oddRolls > 0 && `Roll numbers with letters or signs. Parents can type only digits, so these students cannot open their result. Students: ${d.oddRolls}.`,
  d.skipped > 0 && `Left out, no roll number or class. Rows: ${d.skipped}.`,
  d.noMarks > 0 && `Left out, no marks at all. Students: ${d.noMarks}.`,
  d.asAbsent > 0 && `Written as A, saved as absent. Marks: ${d.asAbsent}. If A is a grade, write the mark instead.`,
  d.notMarks.length > 0 && `Columns left out, most cells are not marks: ${d.notMarks.join(', ')}.`,
  d.repeated.length > 0 && `Written more than once, only the last one is saved: ${d.repeated.slice(0, 5).join(', ')}${d.repeated.length > 5 ? ` and ${d.repeated.length - 5} more` : ''}.`,
].filter(Boolean) as string[];
const blankSetup = { exam: '', full: '100', pass: '35' };

// Choose the exam, which brings its own full and pass marks, then the file.
export const ExcelPicker = ({ value, onChange, school, exams }: { value: Picked | null; onChange: (p: Picked | null) => void; school?: Partial<School>; exams: ExamSummary[] }) => {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [setup, setSetup] = useState(blankSetup), [other, setOther] = useState(false);
  const now = value || setup, change = (part: Partial<Picked>) => (value ? onChange({ ...value, ...part }) : setSetup({ ...setup, ...part } as typeof setup));
  const choose = async (file?: File) => {
    if (!file) return;
    setError(''); setBusy(true);
    try { onChange({ file, data: await readExcel(file), ...setup }); } catch (e) { onChange(null); setError((e as Error).message); }
    setBusy(false);
  };
  const mine = exams.filter((e) => e.schoolId === school?.id), savedAs = (name: string) => mine.find((e) => e.exam.toLowerCase() === name.trim().toLowerCase());
  const names = school?.examTypes || [], more = [...(school?.resultType === 'CGPA' ? SEMESTERS : []), ...EXAMS].filter((n) => !names.includes(n)), saved = savedAs(now.exam);
  const pick = (exam: string) => { const m = marksFor(school, exam, savedAs(exam)); change({ exam, full: String(m.full), pass: String(m.pass), replace: false }); };
  const { full, pass } = marksFor(school, now.exam, saved);
  useEffect(() => { if (now.exam) change({ full: String(full), pass: String(pass) }); }, [full, pass]); // the marks of this exam were changed in the school form
  const low = value && value.data.highest > 0 && value.data.highest <= Number(value.full) / 2;
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className={label}>Exam</legend>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {names.map((n) => { const on = !other && now.exam === n; return (
            <label key={n} className={`px-3 py-2.5 border rounded cursor-pointer focus-within:ring-2 focus-within:ring-gray-900 ${on ? 'border-gray-900 bg-gray-100' : 'border-gray-500 hover:bg-gray-50'}`}>
              <span className="flex items-center gap-2 font-medium"><input type="radio" name="exam" className="w-4 h-4 shrink-0 accent-gray-900" checked={on} onChange={() => { setOther(false); pick(n); }} /> {n}</span>
              <span className="block pl-6 text-sm text-gray-600">Full marks {marksFor(school, n, savedAs(n)).full}</span>
            </label>); })}
          <label className={`px-3 py-2.5 border rounded cursor-pointer focus-within:ring-2 focus-within:ring-gray-900 ${other ? 'border-gray-900 bg-gray-100' : 'border-gray-500 hover:bg-gray-50'}`}>
            <span className="flex items-center gap-2 font-medium"><input type="radio" name="exam" className="w-4 h-4 shrink-0 accent-gray-900" checked={other} onChange={() => { setOther(true); change({ exam: '', replace: false }); }} /> Other exam</span>
            <span className="block pl-6 text-sm text-gray-600">Write its name</span>
          </label>
        </div>
      </fieldset>
      <div className={`grid grid-cols-2 gap-3 ${other ? 'sm:grid-cols-[2fr_1fr_1fr]' : ''}`}>
        {other && <div className="col-span-2 sm:col-span-1"><label className={label} htmlFor="exam">Exam name</label><input id="exam" list="exams" className={input} placeholder="Choose or type" value={now.exam} onChange={(e) => pick(e.target.value)} /><datalist id="exams">{more.map((n) => <option key={n} value={n} />)}</datalist></div>}
        <div><label className={label} htmlFor="full">Full marks</label><input id="full" inputMode="decimal" autoComplete="off" className={input} value={now.full} onChange={(e) => change({ full: upTo(e.target.value, MAX_MARKS) })} /></div>
        <div><label className={label} htmlFor="pass">Pass marks</label><input id="pass" inputMode="decimal" autoComplete="off" className={input} value={now.pass} onChange={(e) => change({ pass: upTo(e.target.value, Number(now.full) || MAX_MARKS) })} /></div>
      </div>
      {!value ? (
        <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); choose(e.dataTransfer.files[0]); }} className="block border-2 border-dashed border-gray-500 rounded p-8 text-center cursor-pointer hover:bg-gray-50 focus-within:ring-2 focus-within:ring-gray-900 transition">
          <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
          <UploadCloud strokeWidth={1.5} size={32} className="mx-auto mb-2 text-gray-600" /><span className="block font-semibold">{busy ? 'Reading the file…' : 'Choose Excel or CSV file'}</span><span className="block text-sm text-gray-600 mt-1">Columns: Roll, Name, Class, Section, DOB, then one column for each subject</span>
        </label>
      ) : (
        <div className="border border-gray-500 rounded p-4 space-y-4">
          <div className="flex items-start gap-3"><FileSpreadsheet strokeWidth={1.5} className="text-emerald-800 shrink-0 mt-0.5" size={18} /><div className="min-w-0 flex-grow"><p className="font-semibold break-words">{value.file.name}</p><p className="text-sm text-gray-600">{studentsIn(value.data)}. Subjects: {value.data.subjects.join(', ')}</p></div><button type="button" onClick={() => { setSetup({ exam: value.exam, full: value.full, pass: value.pass }); onChange(null); }} aria-label="Remove file" className="p-2 -m-1 rounded text-gray-600 hover:bg-gray-200"><X strokeWidth={1.5} size={18} /></button></div>
          {warnings(value.data).length > 0 && <ul className="text-sm text-amber-800 bg-amber-50 border border-amber-500/30 rounded p-3 space-y-1">{warnings(value.data).map((w) => <li key={w}>{w}</li>)}</ul>}
          {low && <p className="text-sm text-amber-800 bg-amber-50 border border-amber-500/30 rounded p-3">The highest mark in this file is {value.data.highest}, but the full marks are {value.full}. Check that the right exam is chosen.</p>}
          {saved && <div className="text-sm border border-gray-300 rounded p-3"><p>{saved.exam} already has {saved.students.toLocaleString('en-IN')} {saved.students === 1 ? 'student' : 'students'}. This file is added to them.</p>
            <label className="mt-1 flex items-center gap-2.5 min-h-[44px] w-fit font-medium"><input type="checkbox" className="w-5 h-5" checked={!!value.replace} onChange={(e) => onChange({ ...value, replace: e.target.checked })} /> Remove them, and keep only this file</label></div>}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-800 flex gap-2"><AlertTriangle strokeWidth={1.5} size={18} className="shrink-0" />{error}</p>}
    </div>
  );
};

const ExcelUpload = ({ data, reload }: { data: AdminData; reload: () => Promise<void> }) => {
  const [id, setId] = useState(''), [picked, setPicked] = useState<Picked | null>(null), [progress, setProgress] = useState<number | null>(null), [note, setNote] = useState<{ ok: boolean; text: string } | null>(null), [remove, setRemove] = useState<{ schoolId: string; exam: string } | null>(null);
  const school = data.schools.find((s) => s.id === id), problem = !id ? 'Please choose the school.' : problemWith(picked, school?.resultType);
  const send = async () => {
    if (!picked || problem) return setNote({ ok: false, text: problem });
    setNote(null); setProgress(0);
    try { setNote({ ok: true, text: await sendResults(id, picked, setProgress) }); setPicked(null); await reload(); } catch (e) { setNote({ ok: false, text: (e as Error).message }); }
    setProgress(null);
  };
  return (
    <div className="space-y-5">
      <section className="border-t border-gray-300 pt-6 space-y-4">
        <div><label className={label} htmlFor="school">School</label><select id="school" className={input} value={id} onChange={(e) => { setId(e.target.value); setNote(null); setPicked((p) => p && { ...p, exam: '', replace: false }); }}><option value="" className="text-gray-900">Choose school</option>{data.schools.map((s) => <option key={s.id} value={s.id} className="text-gray-900">{s.name}</option>)}</select></div>
        <ExcelPicker key={id} value={picked} onChange={(p) => { setPicked(p); setNote(null); }} school={school} exams={data.exams} />
        {note && <p role={note.ok ? 'status' : 'alert'} className={`p-3 rounded border text-sm flex gap-2 ${note.ok ? 'bg-emerald-50 border-emerald-500/40 text-emerald-800' : 'bg-red-50 border-red-500/40 text-red-800'}`}>{note.ok ? <Check strokeWidth={1.5} size={18} className="shrink-0" /> : <AlertTriangle strokeWidth={1.5} size={18} className="shrink-0" />}{note.text}</p>}
        {picked && <button onClick={send} disabled={progress !== null} className="h-12 px-6 rounded btn-accent font-semibold disabled:opacity-60">{progress === null ? 'Upload results' : `Saving ${Math.round(progress * 100)}%`}</button>}
      </section>
      {data.exams.length > 0 && <section><h2 className="font-semibold mb-3">Uploaded results</h2><ul className="border-t border-gray-300 divide-y divide-gray-200">{data.exams.map((e) => <li key={e.schoolId + e.exam} className="px-4 py-3 flex items-center justify-between gap-3 text-sm"><span className="min-w-0"><span className="block font-medium">{e.exam}</span><span className="block text-gray-600 truncate">{data.schools.find((s) => s.id === e.schoolId)?.name}, {e.students.toLocaleString('en-IN')} students</span></span><button onClick={() => setRemove(e)} aria-label={`Delete ${e.exam}`} className="p-3 rounded text-red-800 hover:bg-red-500/10"><Trash2 strokeWidth={1.5} size={18} /></button></li>)}</ul></section>}
      {remove && <Confirm title="Delete these results?" text={`${remove.exam} will be removed from the website for every student. This cannot be undone.`} yes="Delete results" onNo={() => setRemove(null)} onYes={async () => { await storageService.deleteExam(remove.schoolId, remove.exam); setRemove(null); await reload(); }} />}
    </div>
  );
};
export default ExcelUpload;
