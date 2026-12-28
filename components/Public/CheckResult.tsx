import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle } from '../icons';
import { School, StudentResult } from '../../types';
import { storageService } from '../../services/storage';
import { useLook } from '../look';
import { Garland, Stamp } from './Art';
import Footer from './Footer';
import ResultCard from './ResultCard';
import { Logo } from './Logo';
import { flushSync } from 'react-dom';
import { withTransition } from './nav';
import Stage from './Stage';

// The answer first, large, with subject marks right inside. The full printable marksheet comes immediately below it.
const Answer = ({ r, garland }: { r: StudentResult; garland: boolean }) => {
  const marks = Object.entries(r.marks).filter(([k, v]) => k !== 'total' && k !== 'rank' && v !== null && v !== undefined && String(v).trim() !== '');
  const low = marks.filter(([, m]) => typeof m !== 'number' || m < r.passMarks).map(([name]) => name), passed = r.status === 'PASS';
  return (
    <main className="answer">
      <div className="min-w-0">
        <h1 className="title" tabIndex={-1} ref={(el) => el?.focus({ preventScroll: true })}>{r.name || `Roll ${r.roll}`}</h1>
        <p className="lead">Class {r.class}{r.section && ` ${r.section}`}, roll {r.roll}, {r.examType}</p>
        <button type="button" onClick={() => document.getElementById('marksheet')?.scrollIntoView({ behavior: 'smooth' })} className="btn mt-5 no-print">
          View full marksheet &amp; PDF ↓
        </button>
      </div>
      <div className="card score"><div>
        {garland && passed && <Garland />}
        <p className="percent"><span>{r.percentage.toFixed(2)}</span><span>%</span></p>
        <dl><div><dt>Total</dt><dd>{r.totalMarks} of {marks.length * r.fullMarks}</dd></div><div><dt>Position in class</dt><dd>{r.rank} of {r.classTotal}</dd></div>
          <div><dt>Result</dt><dd className={passed ? 'text-green-700' : 'text-red-700'}>{passed ? 'Passed' : 'Not passed'}</dd></div></dl>
        <ul className="mt-4 pt-3 border-t border-black/15 space-y-1.5 text-sm">
          {marks.map(([subject, val]) => {
            const isFail = typeof val !== 'number' || val < r.passMarks;
            return (
              <li key={subject} className="flex items-center justify-between gap-3">
                <span className="truncate">{subject}</span>
                <span className={`font-semibold tabular-nums shrink-0 ${isFail ? 'text-red-700' : ''}`}>
                  {typeof val === 'number' ? `${val} / ${r.fullMarks}` : val}
                </span>
              </li>
            );
          })}
        </ul>
        {!passed && low.length > 0 && <p className="low">Below pass marks or absent: {low.join(', ')}</p>}
        {passed && <Stamp />}
      </div></div>
    </main>
  );
};

const CheckResult = () => {
  const { look } = useLook(), { schoolId } = useParams(), navigate = useNavigate();
  const [school, setSchool] = useState<School | undefined>(() => storageService.knownSchool(schoolId!)), [f, setF] = useState({ class: '', section: '', roll: '', dob: '' });
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [found, setFound] = useState<{ school: School; results: StudentResult[] } | null>(null), [exam, setExam] = useState(0);
  useEffect(() => { storageService.getSchool(schoolId!).then(setSchool, (e) => { if (e.status === 404) navigate('/', { replace: true }); else setError(e.message); }); }, [schoolId, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (!f.class) return setError('Please choose the class.');
    setBusy(true);
    try { const answer = await storageService.findResult({ schoolId: schoolId!, ...f }); withTransition(() => { flushSync(() => { setFound(answer); setExam(0); }); window.scrollTo({ top: 0, behavior: 'instant' }); }); } catch (err: any) { setError(err.message); }
    setBusy(false);
  };


  if (found) return (
    <div className="page print-flat" key="found">
      <Stage title="Result" trail={[{ to: '/', text: 'Home' }, { onClick: () => withTransition(() => flushSync(() => setFound(null))), text: found.school.name }, { text: 'Result' }]} className="short">
        {found.results.length > 1 && <label className="exams">Exam <select value={exam} onChange={(e) => setExam(+e.target.value)}>{found.results.map((r, i) => <option key={r.id} value={i}>{r.examType}</option>)}</select></label>}
        <Answer key={exam} r={found.results[exam]} garland={look === 'hills'} />
      </Stage>
      <section id="marksheet" aria-label="Marksheet" className="paper print-flat"><ResultCard key={exam} result={found.results[exam]} school={found.school} /></section>
      <Footer />
    </div>
  );

  if (!school) return <div className="wait">{error || 'Loading…'}</div>;
  const noResults = Boolean(school.directoryOnly || !school.classes.length || school.students === 0);
  const sections = school.sections[f.class] || [];
  return (
    <div className="page" key="form">
      <Stage title={school.name} trail={[{ to: '/', text: 'Home' }, { text: school.name }]}>
        <main className="split">
          <div>
            {school.logoUrl && <Logo school={school} className="w-20 h-20 rounded-lg p-1 mb-6" />}
            <h1 className="title title-name">{school.name}</h1>
            <p className="lead">{[school.address, school.district].filter(Boolean).join(', ')}{school.tagline && <><br />{school.tagline}</>}</p>
            {school.bgImageUrl && <img src={school.bgImageUrl} alt={`${school.name}`} className="school-photo" />}
          </div>
          {noResults ? (
            <div className="card space-y-5" role="alert">
              <div className="rounded-lg border border-red-300 bg-red-50 p-5 text-red-900 space-y-2">
                <div className="flex items-start gap-3">
                  <AlertTriangle size={22} strokeWidth={1.75} className="shrink-0 mt-0.5 text-red-700" />
                  <div className="space-y-1">
                    <h2 className="text-lg font-semibold text-red-900">Results not published yet</h2>
                    <p className="text-sm leading-6 text-red-800">
                      {school.name} has not published any exam results here yet. Please check back later or contact the school office directly.
                    </p>
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => navigate('/')} className="btn btn-big w-full">Choose another school</button>
            </div>
          ) : (
          <form onSubmit={submit} className="card space-y-5">
            <fieldset>
              <legend className="field-label">Class</legend>
              <div className="picks thin-scroll">{school.classes.map((c) => <label key={c} className="pick"><input type="radio" name="class" value={c} checked={f.class === c} onChange={() => setF({ ...f, class: c, section: '' })} /><span>{c}</span></label>)}</div>
            </fieldset>
            {sections.length > 0 && <div><label className="field-label" htmlFor="section">Section (optional)</label><select id="section" className="field" value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })}><option value="">Choose section</option>{sections.map((s) => <option key={s}>{s}</option>)}</select></div>}
            <div><label className="field-label" htmlFor="roll">Roll number</label><input id="roll" type="text" inputMode="numeric" pattern="[1-9][0-9]*" title="Roll number starts from 1" required placeholder="101" autoComplete="off" className="field tabular-nums" value={f.roll} onChange={(e) => setF({ ...f, roll: e.target.value.replace(/\D/g, '').replace(/^0+/, '') })} /></div>
            <div><label className="field-label" htmlFor="dob">Date of birth, BS or AD</label><input id="dob" type="text" inputMode="tel" required placeholder="2067-04-12" autoComplete="off" className="field tabular-nums" value={f.dob} onChange={(e) => setF({ ...f, dob: e.target.value })} /></div>
            {error && <p role="alert" className="problem"><AlertTriangle size={18} strokeWidth={1.5} className="shrink-0 mt-0.5" />{error}</p>}
            <button disabled={busy} className="btn btn-big w-full">{busy ? 'Checking…' : 'See result'}</button>
          </form>
          )}
        </main>
      </Stage>
      <Footer />
    </div>
  );
};
export default CheckResult;
