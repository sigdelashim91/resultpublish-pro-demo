import React, { useEffect, useState } from 'react';
import { useNavigate, useNavigationType, useParams } from 'react-router-dom';
import { AlertTriangle } from '../icons';
import { ResultType, School, StudentResult } from '../../types';
import { storageService } from '../../services/storage';
import { useLook } from '../look';
import { Garland, Stamp } from './Art';
import Footer from './Footer';
import ResultCard from './ResultCard';
import { Logo } from './Logo';
import { flushSync } from 'react-dom';
import { useMove, withTransition } from './nav';
import { cgpaOf, gradeSheet } from '../../shared/grading.js';
import { typeDob, typeRoll } from '../../shared/normalize.js';
import Stage from './Stage';

// Long names get a smaller size, so they never fill the screen
const long = (name: string) => (name.length > 26 ? 'title-long' : '');

// The answer first, large, with subject marks right inside. The full printable marksheet comes immediately below it.
const Answer = ({ r, all, type = 'PERCENT', garland, exams }: { r: StudentResult; all: StudentResult[]; type?: ResultType; garland: boolean; exams?: React.ReactNode }) => {
  const { rows, passed, gpa } = gradeSheet(r, type), percent = type === 'PERCENT', total = type === 'CGPA' ? cgpaOf(all, r) : null;
  return (
    <main className="answer">
      <div className="min-w-0">
        {exams}
        <h1 className={`title ${long(r.name)}`} tabIndex={-1} ref={(el) => el?.focus({ preventScroll: true })}>{r.name || `Roll ${r.roll}`}</h1>
        <p className="lead">Class {r.class}{r.section && ` ${r.section}`}, roll {r.roll}, {r.examType}</p>
        <button type="button" onClick={() => document.getElementById('marksheet')?.scrollIntoView({ behavior: 'smooth' })} className="btn mt-5 no-print">
          {percent ? 'See marksheet and PDF' : 'See grade sheet and PDF'}
        </button>
      </div>
      <div className="card score"><div>
        {garland && passed && <Garland />}
        <p className="percent"><span>{percent ? r.percentage.toFixed(2) : gpa === null ? 'NG' : gpa.toFixed(2)}</span><span>{percent ? '%' : type === 'GPA' ? ' GPA' : ' SGPA'}</span></p>
        <div className="relative"><dl>{percent && <div><dt>Total</dt><dd>{r.totalMarks} of {rows.length * r.fullMarks}</dd></div>}{total && <div><dt>CGPA</dt><dd>{total.cgpa.toFixed(2)}, {total.semesters} {total.semesters === 1 ? 'semester' : 'semesters'}</dd></div>}{r.sectionTotal && <div><dt>Position in section</dt><dd>{r.sectionRank} of {r.sectionTotal}</dd></div>}<div><dt>Position in {r.sectionTotal ? 'whole class' : 'class'}</dt><dd>{r.rank} of {r.classTotal}</dd></div>
          <div><dt>Result</dt><dd className={passed ? 'text-green-700' : 'text-red-700'}>{passed ? 'Passed' : 'Not passed'}</dd></div></dl>{passed && <Stamp />}</div>
        <ul className="mt-4 pt-3 border-t border-black/15 space-y-1.5 text-sm">
          {rows.map(({ subject, mark, grade, point, fail }) => (
            <li key={subject} className="flex items-center justify-between gap-3">
              <span className="truncate">{subject}</span>
              <span className={`font-semibold tabular-nums shrink-0 ${fail ? 'text-red-700' : ''}`}>
                {!percent ? (fail ? grade : `${grade}, ${point.toFixed(1)}`) : typeof mark === 'number' ? `${mark} / ${r.fullMarks}` : mark}
              </span>
            </li>
          ))}
        </ul>
      </div></div>
    </main>
  );
};

// The last result, kept only while the page is open, so Back and Forward can show it again. `id` is also in its history entry.
type Form = { class: string; section: string; roll: string; dob: string };
type Found = { school: School; results: StudentResult[] };
let last: { id: number; schoolId: string; f: Form; found: Found } | undefined;
const fromHistory = () => (last && history.state?.result === last.id ? last.found : null);

const CheckResult = () => {
  const { look } = useLook(), { schoolId } = useParams(), navigate = useNavigate(), move = useMove();
  const [school, setSchool] = useState<School | undefined>(() => storageService.knownSchool(schoolId!)), cameBack = useNavigationType() === 'POP', [f, setF] = useState<Form>(() => (cameBack && last?.schoolId === schoolId ? last!.f : { class: '', section: '', roll: '', dob: '' }));
  const [error, setError] = useState(''), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [found, setFound] = useState<Found | null>(fromHistory), [exam, setExam] = useState(0);
  useEffect(() => { storageService.getSchool(schoolId!).then((s) => (s.id === schoolId ? setSchool(s) : navigate(`/school/${s.id}`, { replace: true })), (e) => { if (e.status === 404) navigate('/', { replace: true, state: { gone: true } }); else setError(e.message); }); }, [schoolId, navigate]);

  useEffect(() => { const back = () => setFound(fromHistory()); window.addEventListener('popstate', back); return () => window.removeEventListener('popstate', back); }, []); // Back from a result returns to the filled-in form, Forward to the result

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (!f.class) return setError('Please choose the class.');
    setBusy(true);
    try { const answer = await storageService.findResult({ schoolId: schoolId!, ...f }); last = { id: Date.now(), schoolId: schoolId!, f, found: answer }; history.pushState({ ...history.state, result: last.id }, ''); withTransition(() => { flushSync(() => { setFound(answer); setExam(0); }); window.scrollTo({ top: 0, behavior: 'instant' }); }); } catch (err: any) { setError(err.message); if (err.status === 409) { setAsk(true); document.getElementById('section')?.focus(); } }
    setBusy(false);
  };


  if (found) return (
    <div className="page print-flat" key="found">
      <Stage title="Result" trail={[{ to: '/', text: 'Home' }, { onClick: () => history.back(), text: found.school.name }, { text: 'Result' }]} className="short">
        <Answer key={exam} r={found.results[exam]} all={found.results} type={found.school.resultType} garland={look === 'hills'} exams={found.results.length > 1 && <label className="exams">Exam <select value={exam} onChange={(e) => setExam(+e.target.value)}>{found.results.map((r, i) => <option key={r.id} value={i}>{r.examType}</option>)}</select></label>} />
      </Stage>
      <section id="marksheet" aria-label="Marksheet" className="paper print-flat"><ResultCard key={exam} result={found.results[exam]} all={found.results} school={found.school} /></section>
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
            <h1 className={`title title-name ${long(school.name)}`}>{school.name}</h1>
            <p className="lead">{[school.address, school.district].filter(Boolean).join(', ')}{school.tagline && <><br />{school.tagline}</>}</p>
            {school.bgImageUrl && <img src={school.bgImageUrl} alt={school.name} className="school-photo" />}
          </div>
          {noResults ? (
            <div className="card" role="status">
              <h2 className="text-2xl font-semibold">Results are not published yet</h2>
              <p className="muted text-lg mt-2 mb-6">This school has not put any exam results here. Please check again later, or ask the school office.</p>
              <button type="button" onClick={() => move('/')} className="btn btn-big w-full">Choose another school</button>
            </div>
          ) : (
          <form onSubmit={submit} className="card space-y-5">
            <fieldset>
              <legend className="field-label">Class</legend>
              <div className="picks thin-scroll">{school.classes.map((c) => <label key={c} className="pick"><input type="radio" name="class" value={c} checked={f.class === c} onChange={() => { setAsk(false); setF({ ...f, class: c, section: '' }); }} /><span>{c}</span></label>)}</div>
            </fieldset>
            {sections.length > 0 && <div><label className="field-label" htmlFor="section">Section</label><select id="section" className="field" required={ask} aria-describedby="section-note" value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })}><option value="">{ask ? 'Choose section' : 'Find it for me'}</option>{sections.map((s) => <option key={s}>{s}</option>)}</select><p id="section-note" className="field-note">{ask ? 'Two students match, so the section is needed' : 'Not sure? Leave it, the roll number and birth date find it'}</p></div>}
            <div><label className="field-label" htmlFor="roll">Roll number</label><input id="roll" type="text" inputMode="numeric" required placeholder="Only numbers" autoComplete="off" className="field tabular-nums" value={f.roll} onChange={(e) => setF({ ...f, roll: typeRoll(e.target.value) })} /></div>
            <div><label className="field-label" htmlFor="dob">Date of birth in BS</label><input id="dob" type="text" inputMode="numeric" required placeholder="2067/04/12" aria-describedby="dob-note" autoComplete="off" className="field tabular-nums" value={f.dob} onChange={(e) => setF({ ...f, dob: typeDob(e.target.value, f.dob) })} /><p id="dob-note" className="field-note">Year, month, day. The slashes come by themselves</p></div>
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
