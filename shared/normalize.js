// Rules used by both the Excel import and the website, so what a parent types matches what the school uploaded.

export const CLASSES = ['Nursery', 'LKG', 'UKG', 'KG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
const place = (c) => (CLASSES.indexOf(c) + 1 || 99);
export const sortClasses = (list) => [...list].sort((a, b) => place(a) - place(b));
export const EXAM_TYPES = ['Annual exam', 'Half yearly', 'First term', 'Second term', 'Third term', 'Monthly test', 'Class test', 'Yearly'];

const PLAIN = /^[!-~]*$/; // most cells: nothing to tidy
const ascii = (v) => {
  const s = String(v ?? '');
  return PLAIN.test(s) ? s : s.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966).replace(/\s+/g, ' ').trim();
};

export const clean = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '').replace(/\s+/g, ' ').trim());

const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
const WORDS = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, SEVEN: 7, EIGHT: 8, NINE: 9, TEN: 10, ELEVEN: 11, TWELVE: 12 };
const PRE = { NURSERY: 'Nursery', NURSARY: 'Nursery', NUR: 'Nursery', LKG: 'LKG', UKG: 'UKG', KG: 'KG' };

function classWord(w) {
  if (PRE[w]) return PRE[w];
  if (ROMAN[w]) return String(ROMAN[w]);
  if (WORDS[w]) return String(WORDS[w]);
  const n = /^0*(\d{1,2})(?:ST|ND|RD|TH)?$/.exec(w);
  return n && +n[1] >= 1 && +n[1] <= 12 ? String(+n[1]) : null;
}

// "Class 3", "10th", "IX", "nursary", "10A", "Grade 5 - B" -> { name, section }
const classCache = new Map();
export function normalizeClass(value) {
  let c = classCache.get(value);
  if (!c) { c = readClass(value); if (classCache.size < 5000) classCache.set(value, c); }
  return { ...c };
}
function readClass(value) {
  const text = ascii(value).toUpperCase().replace(/^(CLASS|GRADE|STD|STANDARD)\b[\s.:-]*/, '');
  if (!text) return { name: '', section: '' };
  const compact = text.replace(/[.\s]/g, '');
  const whole = classWord(compact);
  if (whole) return { name: whole, section: '' };
  const split = /^(\d{1,2}(?:ST|ND|RD|TH)?|[A-Z]+)[\s\-/(]+([A-Z0-9]+)\)?$/.exec(text) || /^(\d{1,2})([A-Z])$/.exec(compact);
  const name = split && classWord(split[1]);
  if (name) return { name, section: split[2] };
  return { name: text.slice(0, 20), section: '' };
}

export const normalizeSection = (v) => ascii(v).toUpperCase().replace(/^(SECTION|SEC)\b[\s.:-]*/, '').slice(0, 10);

export function rollKey(v) {
  const t = ascii(v).toUpperCase().replace(/\s/g, '');
  return (/^\d+(\.0+)?$/.test(t) ? t.replace(/\.0+$/, '').replace(/^0+(?=\d)/, '') : t).slice(0, 30);
}

// "A to G", "A-G", "A, B, C", "Red, Blue" -> ['A', ...]
export function parseSections(text) {
  const out = [];
  for (const part of ascii(text).toUpperCase().split(/[,;\n]+/)) {
    const range = /^\s*([A-Z])\s*(?:TO|-|–)\s*([A-Z])\s*$/.exec(part);
    if (range && range[1] <= range[2]) {
      for (let c = range[1].charCodeAt(0); c <= range[2].charCodeAt(0); c++) out.push(String.fromCharCode(c));
    } else if (normalizeSection(part)) out.push(normalizeSection(part));
  }
  return [...new Set(out)];
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// Returns 'YYYY-MM-DD' or ''. Days go to 32 because Bikram Sambat months do, so this is text, never a Date.
export function normalizeDob(value, order = 'dmy') {
  if (value instanceof Date) return Number.isNaN(+value) ? '' : value.toISOString().slice(0, 10);
  if (typeof value === 'number' && value > 10000 && value < 80000) return new Date(Math.round((value - 25569) * 864e5)).toISOString().slice(0, 10);
  const t = ascii(value).replace(/[T ]\d{1,2}:\d{2}.*$/, '');
  let y, m, d, x;
  if ((x = /^(\d{4})\s*[-/.\s]\s*(\d{1,2})\s*[-/.\s]\s*(\d{1,2})$/.exec(t)) || (x = /^(\d{4})(\d{2})(\d{2})$/.exec(t))) [, y, m, d] = x;
  else if ((x = /^(\d{1,2})\s*[-/.\s]\s*(\d{1,2})\s*[-/.\s]\s*(\d{4})$/.exec(t))) {
    [, d, m, y] = x;
    if (order === 'mdy') [d, m] = [m, d];
    if (+m > 12 && +d <= 12) [d, m] = [m, d];
  } else if ((x = /^(\d{1,2})[-\s]([a-z]{3})[a-z]*[-,\s]+(\d{4})$/i.exec(t))) { d = x[1]; m = MONTHS.indexOf(x[2].toLowerCase()) + 1; y = x[3]; }
  else if ((x = /^([a-z]{3})[a-z]*\s(\d{1,2}),?\s(\d{4})$/i.exec(t))) { d = x[2]; m = MONTHS.indexOf(x[1].toLowerCase()) + 1; y = x[3]; }
  if (!(+y >= 1900 && +y <= 2200 && +m >= 1 && +m <= 12 && +d >= 1 && +d <= 32)) return '';
  return `${y}-${String(+m).padStart(2, '0')}-${String(+d).padStart(2, '0')}`;
}

// number, 'ABS', null (blank, so ignored) or undefined (cannot be read as a mark)
export function parseMark(value) {
  if (typeof value === 'number') return value >= 0 && value < 10000 ? value : undefined;
  const t = ascii(value);
  if (/^\d{1,4}$/.test(t)) return Number(t);
  if (!t || /^[-–—*#✱]+$/.test(t)) return null; // blank, dash or star: the student does not take this subject
  if (/^(abs|absent|ab|a\.b\.?)$/i.test(t)) return 'ABS';
  const n = /^(\d{1,4}(?:\.\d+)?)\s*(?:\*|%|\/\s*\d+)?$/.exec(t);
  return n ? Number(n[1]) : undefined;
}

const ROLES = [
  ['roll', /^(student)?(roll|rollno|rollnumber|symbolno|symbolnumber|symbol|rn|रोलनं|रोल)$/],
  ['name', /^(student|students|full)?(name|fullname)(ofstudent)?$|^student$|^(विद्यार्थीको)?नाम$/],
  ['dob', /^(student)?(dob|dateofbirth|birthdate|birthday|bdate|जन्ममिति)(bs|ad)?$/],
  ['section', /^(section|sec|div|सेक्सन)$/],
  ['phone', /phone|mobile|contact|^(parent|parents|guardian|guardians)(no|number|num)$/],
  ['class', /^(class|std|standard|कक्षा)(name)?$/],
];
const NOT_SUBJECT = /^((grand|sub)?total(marks?|obtained)?|(marks?)?obtained(marks?)?|fullmarks?|passmarks?|percent(age)?|per|gpa|cgpa|gradepoint|result|results|rank|position|division|remarks?|sn|sno|serial(no)?|id|studentid|regno|registrationno|address|district|gender|sex|parents?(name)?|guardians?(name)?|fathers?(name)?|mothers?(name)?|attendance|email|photo|school|schoolname|exam|year|age|bloodgroup)$/;

// Works out what each Excel column is. Subject names are kept exactly as written.
export function detectColumns(headers, rows) {
  const taken = new Set();
  const cols = headers.map((h, index) => {
    const title = clean(h);
    const key = title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
    const values = rows.map((r) => r[index]).filter((v) => clean(v) !== '');
    if (!title) return { index, title, role: 'ignore', reason: 'No heading' };
    const role = ROLES.find(([name, re]) => !taken.has(name) && re.test(key));
    if (role) { taken.add(role[0]); return { index, title, role: role[0] }; }
    if (key === 'grade') return { index, title, role: 'grade', values };
    if (NOT_SUBJECT.test(key)) return { index, title, role: 'ignore', reason: 'Not a subject' };
    const readable = values.filter((v) => parseMark(v) !== undefined).length;
    if (values.length && readable < values.length / 2) return { index, title, role: 'ignore', reason: 'Not marks' };
    return { index, title, role: 'subject' };
  });
  // In Nepal "Grade" can mean the class or the letter grade; the values decide.
  for (const c of cols) if (c.role === 'grade') {
    const isClass = !taken.has('class') && c.values.length && c.values.every((v) => CLASSES.includes(normalizeClass(v).name));
    Object.assign(c, isClass ? { role: 'class' } : { role: 'ignore', reason: 'Not a subject' });
    delete c.values;
    if (isClass) taken.add('class');
  }
  return cols;
}

// The heading row is not always row 1: schools often put their name above it.
export function findHeaderRow(rows) {
  let best = -1, score = 1;
  rows.slice(0, 15).forEach((row, i) => {
    const n = detectColumns(row, []).filter((c) => !['ignore', 'subject'].includes(c.role)).length;
    if (n > score) { best = i; score = n; }
  });
  return best;
}

// month-first files (US Excel) give themselves away when the second number is above 12
export function detectDobOrder(values) {
  let mdy = 0, dmy = 0;
  for (const v of values) {
    const x = /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{4}/.exec(ascii(v));
    if (x) { if (+x[2] > 12) mdy++; else if (+x[1] > 12) dmy++; }
  }
  return mdy > dmy ? 'mdy' : 'dmy';
}

export function suggestFullMarks(values, fallback = 100) {
  const max = Math.max(0, ...values.map(parseMark).filter((m) => typeof m === 'number'));
  if (!max) return fallback;
  if (max > fallback) return Math.ceil(max / 50) * 50;
  return fallback;
}
