import React from 'react';
import { AdminData } from '../../types';

const num = (n: number) => n.toLocaleString('en-IN');
const Card = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="border-t border-gray-300 pt-5 min-w-0"><h2 className="font-semibold mb-3">{title}</h2>{children}</section>;

// Horizontal bars, one colour: the length is the value, and the number is always written.
const Bars = ({ rows, max, unit = '' }: { rows: { key: string; name: string; note?: string; value: number }[]; max: number; unit?: string }) => (
  <ul className="space-y-2.5">{rows.map((r) => <li key={r.key} title={`${r.name}: ${num(r.value)}${unit}`}>
    <div className="flex justify-between gap-3 text-sm mb-1"><span className="truncate">{r.name}{r.note && <span className="text-gray-500"> {r.note}</span>}</span><span className="tabular-nums shrink-0">{num(r.value)}{unit}</span></div>
    <div className="h-2.5 rounded-r bg-gray-200"><div className="h-full rounded-r bg-accent" style={{ width: `${max ? Math.max(r.value ? 1 : 0, (r.value / max) * 100) : 0}%` }} /></div></li>)}</ul>
);

const Dashboard = ({ data, go }: { data: AdminData; go: (view: string) => void }) => {
  const { schools, exams, logs } = data;
  const published = schools.filter((s) => s.students).length;
  const stats = [['Student results', schools.reduce((n, s) => n + (s.students || 0), 0)], ['Schools', schools.length], ['Published', published], ['Not published', schools.length - published]] as const;
  const biggest = [...schools].filter((s) => s.students).sort((a, b) => b.students! - a.students!).slice(0, 6);
  const nameOf = (id: string) => schools.find((s) => s.id === id)?.name || '';
  if (!schools.length) return <div className="border-y border-gray-300 py-10"><p className="mb-4">No schools yet. Add the first one to get started.</p><button onClick={() => go('SCHOOLS')} className="h-11 px-5 rounded btn-accent font-semibold">Add school</button></div>;
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr] gap-x-6 gap-y-4 pb-2">{stats.map(([name, n], i) => <div key={name} className={i ? 'self-end' : 'col-span-3 lg:col-span-1'}><dt className="text-gray-600 text-sm">{name}</dt><dd className={`font-medium tabular-nums leading-none mt-2 ${i ? 'text-3xl' : 'text-6xl'}`}>{num(n)}</dd></div>)}</dl>
      <div className="grid lg:grid-cols-[3fr_2fr] gap-x-12 gap-y-8 items-start">
        <Card title="Student results by school">{biggest.length ? <Bars max={biggest[0].students!} rows={biggest.map((s) => ({ key: s.id, name: s.name, value: s.students! }))} /> : <p className="text-gray-600 text-sm">Upload an Excel file to see this chart.</p>}</Card>
        <Card title="Pass rate of the latest exams">{exams.length ? <Bars max={100} unit="%" rows={exams.slice(0, 6).map((e) => ({ key: e.schoolId + e.exam, name: e.exam, note: nameOf(e.schoolId), value: Math.round((e.passed / e.students) * 100) }))} /> : <p className="text-gray-600 text-sm">Upload an Excel file to see this chart.</p>}</Card>
        <Card title="Recently added schools"><ul className="divide-y divide-gray-200 -my-2">{schools.slice(0, 5).map((s) => <li key={s.id} className="py-2.5 flex justify-between gap-3 text-sm"><span className="min-w-0"><span className="block font-medium truncate">{s.name}</span><span className="block text-gray-500 truncate">{s.district}</span></span><span className={`shrink-0 ${s.students ? 'text-emerald-800' : 'text-gray-500'}`}>{s.students ? 'Published' : 'Not published'}</span></li>)}</ul></Card>
        <Card title="History">{logs.length ? <ul tabIndex={0} aria-label="History" className="divide-y divide-gray-200 -my-2 max-h-72 overflow-y-auto thin-scroll pr-2">{logs.map((l) => <li key={l.id} className="py-2.5 text-sm"><p><span className={l.type === 'warning' ? 'text-amber-800' : ''}>{l.action}</span> <span className="text-gray-500">{new Date(l.timestamp).toLocaleString()}</span></p><p className="text-gray-600 break-words">{l.details}</p></li>)}</ul> : <p className="text-gray-600 text-sm">Nothing yet.</p>}</Card>
      </div>
    </div>
  );
};
export default Dashboard;
