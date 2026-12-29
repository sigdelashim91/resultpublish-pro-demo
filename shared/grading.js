import { MAX_MARKS } from './normalize.js';

// The three ways a school can show its results. A school that has not chosen keeps the percentage marksheet.
export const RESULT_TYPES = [
  { id: 'PERCENT', name: 'Percentage', text: 'Traditional marksheet with marks, total and percent', example: '78.50%' },
  { id: 'GPA', name: 'GPA', text: 'School grade sheet with NEB letter grades', example: '3.20' },
  { id: 'CGPA', name: 'CGPA', text: 'College grade sheet, each exam is one semester', example: '3.45' },
];
export const SEMESTERS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'].map((n) => `${n} Semester`);

// Lowest percent, letter, grade point. GPA: NEB letter grading. CGPA: Tribhuvan University semester system.
const NEB = [[90, 'A+', 4], [80, 'A', 3.6], [70, 'B+', 3.2], [60, 'B', 2.8], [50, 'C+', 2.4], [40, 'C', 2], [0, 'D', 1.6]];
const SCALES = { PERCENT: NEB, GPA: NEB, CGPA: [[90, 'A', 4], [80, 'A-', 3.7], [70, 'B+', 3.3], [60, 'B', 3], [0, 'B-', 2.7]] };
// Below this percent the scale has no passing grade, whatever pass marks the school writes.
export const LEAST_PASS = { PERCENT: 0, GPA: 35, CGPA: 50 };

// ---- Exams and their marks ----
// No rule in Nepal fixes the full marks of a term paper, so these are only a start that each school can change.
export const EXAMS = ['First Term', 'Mid Term', 'Second Term', 'Third Term', 'Half Yearly', 'Final Examination', 'Annual Examination', 'Monthly Test', 'Class Test', 'Unit Test'];
export const firstExams = (type) => (type === 'CGPA' ? SEMESTERS.slice(0, 2) : ['First Term', 'Mid Term', 'Second Term', 'Final Examination']);
export const passFor = (full, type = 'PERCENT') => Math.ceil((full * (LEAST_PASS[type] || 35)) / 100);
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
// What the school wrote for this exam, else what its saved results used, else the usual marks
export function marksFor(school, exam, saved) {
  const own = Object.entries(school?.examMarks || {}).find(([name]) => same(name, exam))?.[1] || (saved?.full && { full: saved.full, pass: saved.pass });
  const full = own ? own.full : /term|half yearly|test/i.test(exam) && !/final|annual/i.test(exam) ? 50 : MAX_MARKS;
  return { full, pass: own ? own.pass : passFor(full, school?.resultType) };
}
// Keeps only real marks, for exams the school has
export const tidyExamMarks = (marks, exams) => Object.fromEntries(Object.entries(marks || {}).map(([name, m]) => [exams.find((e) => same(e, name)), { full: Number(m?.full), pass: Number(m?.pass) }])
  .filter(([name, m]) => name && m.full > 0 && m.full <= MAX_MARKS && m.pass >= 0 && m.pass <= m.full));

export function gradeOf(mark, full, pass, type = 'PERCENT') {
  const share = typeof mark === 'number' ? (mark / full) * 100 : 0;
  if (typeof mark !== 'number' || mark < pass || share < LEAST_PASS[type]) return { grade: mark === 'ABS' ? 'ABS' : type === 'GPA' ? 'NG' : 'F', point: 0, fail: true };
  const [, grade, point] = SCALES[type].find(([from]) => share >= from);
  return { grade, point, fail: false };
}

// "A+ 90, A 80, ..." for the foot of a marksheet
export const gradeKey = (type = 'PERCENT') => SCALES[type].map(([from, grade]) => `${grade} ${from || LEAST_PASS[type] || 35}`).join(', ');

// shortcut: every subject counts the same, until schools can write credit hours for each subject
export function gradeSheet(result, type = 'PERCENT') {
  const rows = Object.entries(result.marks).map(([subject, mark]) => ({ subject, mark, ...gradeOf(mark, result.fullMarks, result.passMarks, type) }));
  const passed = rows.every((r) => !r.fail);
  // NEB gives no GPA while a subject is not graded; a college counts it as 0
  const gpa = !rows.length || (type === 'GPA' && !passed) ? null : Math.round(rows.reduce((n, r) => n + r.point, 0) / rows.length * 100) / 100;
  return { rows, passed, gpa };
}

// "Second Semester", "Semester 2", "2nd Sem" and "Sem II" are 2; an exam that is not a semester is 0
export function semesterOf(exam) {
  const t = exam.toLowerCase(); if (!/sem(ester)?\b/.test(t)) return 0;
  const word = SEMESTERS.findIndex((s) => t.includes(s.split(' ')[0].toLowerCase())) + 1, roman = /\b(viii|vii|vi|v|iv|iii|ii|i)\b/.exec(t)?.[1];
  return word || Number(/\d+/.exec(t)?.[0]) || ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii'].indexOf(roman) + 1;
}
// All semesters up to this one, whatever order they were uploaded in. A unit test has no CGPA.
export function cgpaOf(results, result) {
  const at = semesterOf(result.examType); if (!at) return null;
  const all = results.filter((r) => r === result || (semesterOf(r.examType) && semesterOf(r.examType) < at)).map((r) => gradeSheet(r, 'CGPA').gpa ?? 0);
  return { cgpa: Math.round(all.reduce((n, x) => n + x, 0) / all.length * 100) / 100, semesters: all.length };
}
