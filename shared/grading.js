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

export function gradeOf(mark, full, pass, type = 'PERCENT') {
  const share = typeof mark === 'number' ? (mark / full) * 100 : 0;
  if (typeof mark !== 'number' || mark < pass || share < LEAST_PASS[type]) return { grade: mark === 'ABS' ? 'ABS' : type === 'GPA' ? 'NG' : 'F', point: 0, fail: true };
  const [, grade, point] = SCALES[type].find(([from]) => share >= from);
  return { grade, point, fail: false };
}

// shortcut: every subject counts the same, until schools can write credit hours for each subject
export function gradeSheet(result, type = 'PERCENT') {
  const rows = Object.entries(result.marks).map(([subject, mark]) => ({ subject, mark, ...gradeOf(mark, result.fullMarks, result.passMarks, type) }));
  const passed = rows.every((r) => !r.fail);
  // NEB gives no GPA while a subject is not graded; a college counts it as 0
  const gpa = !rows.length || (type === 'GPA' && !passed) ? null : Math.round(rows.reduce((n, r) => n + r.point, 0) / rows.length * 100) / 100;
  return { rows, passed, gpa };
}

// All semesters up to this one
export function cgpaOf(results, result) {
  const all = results.filter((r) => r === result || r.uploadedAt < result.uploadedAt).map((r) => gradeSheet(r, 'CGPA').gpa ?? 0);
  return { cgpa: Math.round(all.reduce((n, x) => n + x, 0) / all.length * 100) / 100, semesters: all.length };
}
