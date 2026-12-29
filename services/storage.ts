import { AdminData, AuditLog, DirectorySchool, Look, School, Social, StudentResult, Suggestion } from '../types';
import nawalpurRaw from '../shared/nawalpur.json';
import { normalizeSchool, schoolMatches } from '../shared/schoolSearch.js';
import { MAX_MARKS, normalizeClass, normalizeDob, normalizeSection, oneStudent, rollKey, sortClasses } from '../shared/normalize.js';
import { sameDay } from '../shared/bsDate.js';
import { tidySocial } from '../shared/social.js';
import { tidyExamMarks } from '../shared/grading.js';

const TOKEN = 'rp_demo_token';
const STORE_KEY = 'rp_demo_state_v1';

export const session = {
  get: () => { try { return sessionStorage.getItem(TOKEN); } catch { return null; } }, // blocked storage: signed in until the page is closed
  set: (t: string) => { try { sessionStorage.setItem(TOKEN, t); } catch { /* blocked */ } },
  clear: () => { try { sessionStorage.removeItem(TOKEN); } catch { /* blocked */ } },
};

export class ApiError extends Error {
  constructor(message: string, public status: number, public needCode = false) {
    super(message);
  }
}

export interface UploadRow {
  name: string;
  roll: string;
  class: string;
  section: string;
  dob: string;
  marks: Record<string, number | string>;
}
export interface Upload {
  schoolId: string;
  exam: string;
  full: number;
  pass: number;
  rows: UploadRow[];
  replace?: boolean; // the results saved for this exam make way for this file
}

interface StoredResult {
  schoolId: string;
  class: string;
  rollKey: string;
  section: string;
  exam: string;
  roll: string;
  name: string;
  dob: string;
  marks: Record<string, number | string>;
  full: number;
  pass: number;
  total: number;
  percentage: number;
  passed: number;
  uploaded: number;
}

interface DemoState {
  schools: School[];
  results: StoredResult[];
  logs: AuditLog[];
  suggestions: Suggestion[];
  look: Look;
  social: Social;
}

const VERIFIED_LOGOS: Record<string, string> = {
  '480010014': './school-logos/480010014.jpg',
};

const directory: DirectorySchool[] = (nawalpurRaw as Array<{ id: string; name: string; town: string; address: string; source: string }>).map(
  ({ id, name, town, address, source }) => ({
    directoryId: id,
    name,
    town,
    address,
    district: 'Nawalpur',
    source,
    logoUrl: VERIFIED_LOGOS[id],
  }),
);
const byCode = new Map(directory.map((s) => [s.directoryId, s]));

const nameKey = (s: { name: string }) => normalizeSchool(s.name).replace(/^shree /, '');
const uniqueDir = new Map<string, DirectorySchool | null>();
for (const row of directory) {
  const key = nameKey(row);
  uniqueDir.set(key, uniqueDir.has(key) ? null : row);
}

function entryFor(s: School): DirectorySchool | undefined {
  if (s.directoryId) return byCode.get(s.directoryId);
  if (/^(nawalparasi|नवलपरासी)$/i.test((s.district || '').trim())) return undefined;
  if (!/^(nawalpur|east nawalpur|nawalpur east|nawalpur susta east)$/.test(normalizeSchool(s.district || ''))) return undefined;
  return uniqueDir.get(nameKey(s)) || undefined;
}

function grade(marks: Record<string, number | string>, full: number, pass: number) {
  let total = 0;
  let n = 0;
  let failed = false;
  for (const m of Object.values(marks)) {
    n++;
    if (typeof m === 'number') {
      total += m;
      if (m < pass) failed = true;
    } else {
      failed = true;
    }
  }
  return {
    total: Math.round(total * 100) / 100,
    percentage: n ? Math.min(100, Math.round((total / (n * full)) * 10000) / 100) : 0,
    passed: failed ? 0 : 1,
  };
}

const SAMPLE_ROWS: UploadRow[] = [
  { roll: '1', name: 'Sample Student One', class: '10', section: 'A', dob: '2067-04-12', marks: { English: 88, Nepali: 81, Mathematics: 95, Science: 90, 'Social Studies': 84, Computer: 92 } },
  { roll: '2', name: 'Sample Student Two', class: '10', section: 'A', dob: '2067-08-03', marks: { English: 72, Nepali: 78, Mathematics: 65, Science: 70, 'Social Studies': 74, Computer: 80 } },
  { roll: '3', name: 'Sample Student Three', class: '10', section: 'A', dob: '2066-11-20', marks: { English: 54, Nepali: 61, Mathematics: 28, Science: 47, 'Social Studies': 58, Computer: 63 } },
  { roll: '4', name: 'Sample Student Four', class: '10', section: 'B', dob: '2067-01-15', marks: { English: 66, Nepali: 'ABS', Mathematics: 59, Science: 62, 'Social Studies': 70, Computer: 75 } },
  { roll: '5', name: 'Sample Student Five', class: '10', section: 'B', dob: '2011-02-10', marks: { English: 91, Nepali: 85, Mathematics: 89, Science: 94, 'Social Studies': 88, Computer: 96 } },
  { roll: '1', name: 'Sample Student Six', class: '9', section: 'A', dob: '2068-05-09', marks: { English: 77, Nepali: 82, Mathematics: 71, Science: 69, 'Social Studies': 80 } },
];

function makeStoredResults(schoolId: string, exam: string, rows: UploadRow[], now: number): StoredResult[] {
  return rows.map((r) => {
    const cls = normalizeClass(r.class);
    const sec = normalizeSection(r.section) || cls.section.slice(0, 20);
    const g = grade(r.marks, 100, 35);
    return {
      schoolId,
      class: cls.name,
      rollKey: rollKey(r.roll),
      section: sec,
      exam,
      roll: r.roll,
      name: r.name,
      dob: normalizeDob(r.dob),
      marks: r.marks,
      full: 100,
      pass: 35,
      total: g.total,
      percentage: g.percentage,
      passed: g.passed,
      uploaded: now,
    };
  });
}

function seedState(): DemoState {
  const now = Date.now();
  const nawalpurEntry = byCode.get('480010014');
  const schools: School[] = [
    {
      id: 'nawalpur-academy-demo',
      directoryId: '480010014',
      name: nawalpurEntry?.name || 'Nawalpur Academy',
      district: 'Nawalpur',
      address: nawalpurEntry?.address || 'Kawasoti-2, Nawalpur',
      phone: '',
      email: '',
      tagline: 'Demo preview with sample exam results',
      logoUrl: './school-logos/480010014.jpg',
      themeColor: '#1d4ed8',
      marksheetTemplate: 'CLASSIC',
      classes: ['9', '10'],
      sections: { '9': ['A'], '10': ['A', 'B'] },
      optionalSubjects: {},
      examTypes: ['First Term', 'Final Examination'],
      created: now,
    },
    {
      id: 'sample-test-school',
      name: 'Sample Test School',
      district: 'Kaski',
      address: 'Example Road, Pokhara',
      phone: '',
      email: '',
      tagline: 'Made-up data for testing',
      themeColor: '#2563eb',
      marksheetTemplate: 'CLASSIC',
      classes: ['9', '10'],
      sections: { '9': ['A'], '10': ['A', 'B'] },
      optionalSubjects: {},
      examTypes: ['First Term', 'Second Term'],
      created: now - 1000,
    },
  ];
  const results: StoredResult[] = [
    ...makeStoredResults('nawalpur-academy-demo', 'First Term', SAMPLE_ROWS, now),
    ...makeStoredResults('sample-test-school', 'First Term', SAMPLE_ROWS, now - 1000),
    ...makeStoredResults('sample-test-school', 'Second Term', SAMPLE_ROWS, now - 500),
  ];
  return {
    schools,
    results,
    logs: [
      { id: 1, action: 'Demo ready', details: 'Loaded Nawalpur Academy & Sample Test School (browser demo)', timestamp: now, type: 'success' },
    ],
    suggestions: [],
    look: 'hills',
    social: {},
  };
}

// The demo lives in IndexedDB of this browser, which has room for far more students than localStorage.
// 'main' holds everything but the results; 'results' is read again only when its stamp has changed, also by another tab.
type Main = Omit<DemoState, 'results'> & { stamp: string };
let cache: { stamp: string; results: StoredResult[] } | undefined;
let opened: Promise<IDBDatabase> | undefined;
let unsaved: DemoState | undefined; // storage is blocked: the demo lasts until the page is closed

const answer = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const open = () => (opened ??= new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('rp_demo', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('state'); };
  r.onsuccess = () => { r.result.onclose = () => { opened = undefined; }; ok(r.result); };
  r.onerror = () => no(r.error);
}).catch((e) => { opened = undefined; throw e; }));

// The samples, or what an earlier version of the demo kept in localStorage
function firstState(): DemoState {
  try {
    const old = JSON.parse(localStorage.getItem(STORE_KEY) || 'null') as DemoState | null;
    if (Array.isArray(old?.schools) && Array.isArray(old?.results)) return old!;
  } catch { /* blocked or damaged */ }
  return seedState();
}

async function read(): Promise<DemoState> {
  let base: IDBDatabase;
  try { base = await open(); } catch { return (unsaved ??= firstState()); }
  const box = base.transaction('state').objectStore('state'), main = await answer<Main | undefined>(box.get('main'));
  if (!main) return change((state) => state);
  if (cache?.stamp !== main.stamp) cache = { stamp: main.stamp, results: await answer<StoredResult[]>(box.get('results')) };
  return { ...main, results: cache.results };
}

// Reads, changes and saves in one step, so two tabs cannot undo each other. An error inside `edit` saves nothing.
// `state.results` must be given a new list, never changed in place: that is how a change of the results is noticed.
async function change<T>(edit: (state: DemoState) => T): Promise<T> {
  let base: IDBDatabase;
  try { base = await open(); } catch { return edit((unsaved ??= firstState())); }
  const step = base.transaction('state', 'readwrite'), box = step.objectStore('state');
  const saved = new Promise<void>((ok, no) => { step.oncomplete = () => ok(); step.onabort = () => no(step.error); });
  saved.catch(() => {});
  const main = await answer<Main | undefined>(box.get('main'));
  const before = main && (cache?.stamp === main.stamp ? cache.results : await answer<StoredResult[]>(box.get('results')));
  const state: DemoState = main ? { ...main, results: before! } : firstState();
  let result: T, stamp = main?.stamp || '';
  try {
    result = edit(state);
    if (state.results !== before) { stamp = `${Date.now()} ${Math.random()}`; box.put(state.results, 'results'); }
    box.put({ ...state, results: undefined, stamp }, 'main');
  } catch (e) { step.abort(); throw e; }
  try { await saved; } catch { throw new ApiError('This was not saved, because this device has no space left. Free some space, then try again.', 507); }
  cache = { stamp, results: state.results };
  if (!main) try { localStorage.removeItem(STORE_KEY); } catch { /* blocked */ }
  return result;
}

// Every entry has its own id, also two in the same millisecond. Only the last 50 are shown, so only those are kept.
function log(state: DemoState, action: string, details: string, type: AuditLog['type'] = 'success') {
  state.logs = [{ id: Math.max(0, ...state.logs.map((l) => l.id)) + 1, action, details, timestamp: Date.now(), type }, ...state.logs].slice(0, 50);
}

const brief = (s: Partial<School> & { id?: string; name: string; district: string; address: string }) => ({
  id: s.id || '',
  name: s.name,
  district: s.district,
  address: s.address,
  phone: s.phone || '',
  email: s.email || '',
  logoUrl: s.logoUrl,
  themeColor: s.themeColor || '#2563eb',
  marksheetTemplate: (s.marksheetTemplate || 'CLASSIC') as School['marksheetTemplate'],
  classes: s.classes || [],
  sections: s.sections || {},
  optionalSubjects: s.optionalSubjects || {},
  examTypes: s.examTypes || [],
  directoryId: s.directoryId,
});

const clean = (v: unknown, max = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

const known = new Map<string, School>();

export const storageService = {
  directory: async (): Promise<DirectorySchool[]> => directory,

  searchSchools: async (q: string): Promise<School[]> => {
    const state = await read();
    const linked = new Set<string>();
    const explicit = new Set(state.schools.map((s) => s.directoryId).filter(Boolean) as string[]);
    const live = state.schools.map((s) => {
      const entry = entryFor(s);
      if (!entry || (!s.directoryId && explicit.has(entry.directoryId))) return s;
      linked.add(entry.directoryId);
      return { ...s, directoryId: entry.directoryId, alias: entry.name + ' ' + entry.address, logoUrl: s.logoUrl || entry.logoUrl };
    });
    const nq = normalizeSchool(q || '');
    const rank = (s: { name: string; directoryId?: string }) => {
      const n = normalizeSchool(s.name);
      return n === nq || s.directoryId === nq ? 2 : n.startsWith(nq) ? 1 : 0;
    };
    const sort = (a: { name: string; directoryId?: string }, b: { name: string; directoryId?: string }) =>
      rank(b) - rank(a) || a.name.localeCompare(b.name);
    const matches = (schoolMatches(live, q || '') as School[]).sort(sort).slice(0, 8).map((s) => brief(s));
    if (matches.length === 8) return matches;
    const extra = (schoolMatches(directory, q || '') as DirectorySchool[])
      .filter((s) => !linked.has(s.directoryId))
      .sort(sort)
      .slice(0, 8 - matches.length)
      .map((s) => ({
        ...brief(s),
        id: 'listing-' + s.directoryId,
        directoryOnly: true,
        directoryId: s.directoryId,
      }));
    return matches.concat(extra);
  },

  knownSchool: (id: string) => known.get(id),

  getSchool: async (id: string): Promise<School> => {
    const state = await read();
    const entry = id.startsWith('listing-') ? byCode.get(id.slice('listing-'.length)) : undefined;
    // an old link to a listing opens the school that has the results
    const found = entry ? state.schools.find((s) => s.directoryId === entry.directoryId) || state.schools.find((s) => entryFor(s) === entry) : state.schools.find((s) => s.id === id);
    if (found) {
      const students = state.results.filter((r) => r.schoolId === found.id).length;
      const withCount = { ...found, students };
      known.set(found.id, withCount);
      return withCount;
    }
    if (entry) {
      const listing: School = {
        ...brief(entry),
        id,
        directoryId: entry.directoryId,
        directoryOnly: true,
        classes: [],
        sections: {},
        optionalSubjects: {},
        examTypes: [],
        students: 0,
      };
      known.set(id, listing);
      return listing;
    }
    throw new ApiError('School not found.', 404);
  },

  getLook: async (): Promise<{ look: Look; social: Social }> => {
    const state = await read();
    return { look: state.look, social: state.social };
  },

  saveSocial: async (social: Social): Promise<{ look: Look; social: Social }> => {
    return change((state) => {
      state.social = tidySocial(social);
      return { look: state.look, social: state.social };
    });
  },

  saveLook: async (look: Look): Promise<{ look: Look }> => {
    return change((state) => {
      state.look = look;
      return { look };
    });
  },

  findResult: async (q: { schoolId: string; class: string; section: string; roll: string; dob: string }): Promise<{ school: School; results: StudentResult[] }> => {
    const state = await read();
    const cls = normalizeClass(q.class).name;
    const key = rollKey(q.roll);
    const section = normalizeSection(q.section);
    const dob = normalizeDob(q.dob);
    if (!cls || !key) throw new ApiError('Please choose the class and write the roll number.', 400);
    if (!dob) throw new ApiError('Please write the date of birth as year-month-day, for example 2067/04/12.', 400);
    const school = state.schools.find((s) => s.id === q.schoolId);
    if (!school) throw new ApiError('School not found.', 404);
    const days = sameDay(dob);
    const rows: StoredResult[] | null = oneStudent(state.results
      .filter((r) => r.schoolId === school.id && r.class === cls && r.rollKey === key && days.includes(r.dob))
      .sort((a, b) => b.uploaded - a.uploaded), section);
    if (!rows) throw new ApiError('More than one student matches. Please choose the section too.', 409);

    if (!rows.length) {
      const inClass = state.results
        .filter((r) => r.schoolId === school.id && r.class === cls && r.rollKey === key)
        .filter((r) => !section || !r.section || r.section === section);
      const hasClass = state.results.some((r) => r.schoolId === school.id && r.class === cls);
      const where = `${/^\d/.test(cls) ? `class ${cls}` : cls}${section ? ` section ${section}` : ''}`;
      throw new ApiError(
        inClass.length
          ? 'The date of birth does not match the school record. Please check the year, month and day.'
          : hasClass
            ? `Roll number ${clean(q.roll, 20)} was not found in ${where}. Please check the roll number${section ? ' and section' : ''}.`
            : `The result of ${where} is not published yet.`,
        404,
      );
    }

    return {
      school,
      results: rows.map((r) => {
        const sameExam = state.results.filter((x) => x.schoolId === school.id && x.exam === r.exam && x.class === r.class);
        const place = (list: StoredResult[]) => 1 + list.filter((x) => x.passed > r.passed || (x.passed === r.passed && x.percentage > r.percentage)).length;
        const sameSection = r.section ? sameExam.filter((x) => x.section === r.section) : [];
        return {
          id: r.exam,
          schoolId: school.id,
          examType: r.exam,
          name: r.name,
          roll: r.roll,
          class: r.class,
          section: r.section,
          dob,
          marks: r.marks,
          fullMarks: r.full,
          passMarks: r.pass,
          totalMarks: r.total,
          percentage: r.percentage,
          status: r.passed ? 'PASS' : 'FAIL',
          uploadedAt: r.uploaded,
          rank: place(sameExam),
          classTotal: sameExam.length,
          ...(r.section && { sectionRank: place(sameSection), sectionTotal: sameSection.length }),
        };
      }),
    };
  },

  sendSuggestion: async (message: string) => {
    const text = clean(message, 1000);
    if (!text) throw new ApiError('Please write something first.', 400);
    return change((state) => {
      state.suggestions.unshift({ id: Date.now(), message: text, timestamp: Date.now() });
      return { ok: true };
    });
  },

  login: async (user: string, pass: string, _code: string) => {
    if (!user.trim() || !pass.trim()) throw new ApiError('Enter any username and password for the demo.', 400);
    session.set('demo-session');
  },

  needsSetup: async () => ({ needed: false }),

  setup: async (_f: { key: string; user: string; pass: string; code: string }) => {
    session.set('demo-session');
  },

  logout: async () => {
    session.clear();
  },

  getAdmin: async (): Promise<AdminData> => {
    const state = await read();
    const schools = state.schools.map((s) => {
      const mine = state.results.filter((r) => r.schoolId === s.id);
      return {
        ...s,
        students: mine.length,
        lastUpload: mine.reduce((m, r) => Math.max(m, r.uploaded), 0),
      };
    });
    const examMap = new Map<string, { schoolId: string; exam: string; students: number; passed: number; at: number; full: number; pass: number }>();
    for (const r of state.results) {
      const key = `${r.schoolId}::${r.exam}`;
      const cur = examMap.get(key) || { schoolId: r.schoolId, exam: r.exam, students: 0, passed: 0, at: 0, full: r.full, pass: r.pass };
      cur.students++;
      cur.passed += r.passed;
      cur.at = Math.max(cur.at, r.uploaded);
      examMap.set(key, cur);
    }
    return {
      schools,
      exams: [...examMap.values()].sort((a, b) => b.at - a.at),
      logs: state.logs.slice(0, 50),
      suggestions: state.suggestions.slice(0, 200),
    };
  },

  // the same rules as saveSchool in api.mjs
  saveSchool: async (s: School): Promise<School> => {
    return change((state) => {
      const others = state.schools.filter((x) => x.id !== s.id);
      if (!clean(s.name) || !clean(s.district)) throw new ApiError('School name and district are required.', 400);
      if (s.directoryId && others.some((x) => x.directoryId === s.directoryId)) throw new ApiError('This directory entry is already linked. Edit the saved school instead.', 409);
      const place = (x: School) => [x.name, x.district, x.address].map((v) => clean(v)).join('|').toLowerCase();
      if (others.some((x) => place(x) === place(s))) throw new ApiError('Another school has this name and place. Write a fuller address, so parents can tell them apart.', 409);
      const idx = state.schools.findIndex((x) => x.id === s.id);
      // a form opened before an upload does not know the new classes and exams
      const mine = state.results.filter((r) => r.schoolId === s.id), sections = { ...s.sections };
      for (const r of mine) if (r.section && !sections[r.class]?.includes(r.section)) sections[r.class] = [...(sections[r.class] || []), r.section].sort();
      const examTypes = [...new Set([...(s.examTypes || []).map((e) => clean(e, 60)).filter(Boolean), ...mine.map((r) => r.exam)])];
      const saved: School = {
        ...s,
        examMarks: tidyExamMarks(s.examMarks, examTypes),
        sections,
        classes: sortClasses([...new Set([...(s.classes || []).map((c) => clean(c, 20)).filter(Boolean), ...mine.map((r) => r.class)])]),
        examTypes,
        created: idx >= 0 ? state.schools[idx].created : Date.now(),
      };
      if (idx >= 0) state.schools[idx] = saved;
      else state.schools.unshift(saved);
      log(state, idx >= 0 ? 'School updated' : 'School added', saved.name);
      known.set(saved.id, saved);
      return saved;
    });
  },

  deleteSchool: async (id: string) => {
    return change((state) => {
      const found = state.schools.find((s) => s.id === id);
      state.schools = state.schools.filter((s) => s.id !== id);
      state.results = state.results.filter((r) => r.schoolId !== id);
      if (found) log(state, 'School removed', found.name, 'warning');
      known.delete(id);
      return { ok: true };
    });
  },

  deleteExam: async (schoolId: string, exam: string) => {
    return change((state) => {
      state.results = state.results.filter((r) => !(r.schoolId === schoolId && r.exam === exam));
      log(state, 'Exam removed', exam, 'warning');
      return { ok: true };
    });
  },

  // the same rules as saveResults in api.mjs; nothing in the state changes until every row is accepted
  saveResults: async ({ schoolId, exam: typed, full, pass, rows, replace }: Upload, onProgress?: (share: number) => void) => {
    return change((state) => {
      const school = state.schools.find((s) => s.id === schoolId);
      if (!school) throw new ApiError('School not found.', 404);
      const exam = school.examTypes.find((e) => e.toLowerCase() === clean(typed, 60).toLowerCase()) || clean(typed, 60);
      if (!exam) throw new ApiError('Please choose the exam.', 400);
      if (!(full > 0 && full <= MAX_MARKS)) throw new ApiError(`Full marks must be between 1 and ${MAX_MARKS}.`, 400);
      if (!(pass >= 0 && pass <= full)) throw new ApiError('Pass marks must be between 0 and the full marks.', 400);
      const inExam = state.results.filter((r) => r.schoolId === schoolId && r.exam === exam);
      const now = inExam.length ? Math.min(...new Set(inExam.map((r) => r.uploaded))) : Date.now();
      const foundClasses: Record<string, Set<string>> = {};
      const id = (cls: string, key: string, section: string) => `${schoolId}|${cls}|${key}|${section}|${exam}`;
      const map = new Map(state.results.filter((r) => !(replace && r.schoolId === schoolId && r.exam === exam)).map((r) => [`${r.schoolId}|${r.class}|${r.rollKey}|${r.section}|${r.exam}`, r]));
      const allSections = new Set(inExam.map((r) => r.section));
      let count = 0, clashes = 0, example = '';
      for (const r of rows) {
        const cls = normalizeClass(r.class);
        const section = normalizeSection(r.section) || cls.section.slice(0, 20);
        const key = rollKey(r.roll);
        if (!cls.name || !key) continue;
        const marks = Object.fromEntries(
          Object.entries(r.marks || {}).map(([k, v]) => [clean(k, 60), typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) / 100 : v === 'F' ? 'F' : 'ABS']),
        );
        if (!Object.keys(marks).length) continue;
        const wrong = Object.entries(marks).find(([, m]) => typeof m === 'number' && (m < 0 || m > full));
        if (wrong) throw new ApiError(`Nothing was saved. ${wrong[0]} for roll ${clean(r.roll, 30)} is ${wrong[1]}. Marks must be between 0 and ${full}.`, 400);
        const g = grade(marks, full, pass), dob = normalizeDob(r.dob), name = clean(r.name, 120);
        for (const other of section ? [''] : allSections) { // the same student, uploaded once with a section and once without
          const was = other !== section && map.get(id(cls.name, key, other));
          if (was && dob && was.dob === dob && was.name === name) map.delete(id(cls.name, key, other));
        }
        const taken = map.get(id(cls.name, key, section));
        if (taken && taken.name !== name && (taken.dob !== dob || !taken.dob)) { clashes++; example ||= `roll ${clean(r.roll, 30)} in class ${cls.name}${section && ` ${section}`} is saved as ${taken.name || 'a student without a name'}, but this file says ${name || 'nothing'}`; continue; }
        map.set(id(cls.name, key, section), { schoolId, class: cls.name, rollKey: key, section, exam, roll: clean(r.roll, 30), name, dob, marks, full, pass, total: g.total, percentage: g.percentage, passed: g.passed, uploaded: now });
        allSections.add(section);
        (foundClasses[cls.name] ??= new Set()).add(section);
        count++;
      }
      if (clashes) throw new ApiError(`Nothing was saved. ${exam} already has other students with ${clashes === 1 ? 'the same roll number' : `${clashes.toLocaleString('en-IN')} of these roll numbers`}: ${example}. To use this file instead of the saved results, tick “Remove them” under the exam.`, 409);
      state.results = [...map.values()];

      for (const [c, set] of Object.entries(foundClasses)) {
        if (!school.classes.includes(c)) school.classes.push(c);
        const names = [...new Set([...(school.sections[c] || []), ...set])].filter(Boolean).sort();
        if (names.length) school.sections[c] = names;
      }
      school.classes = sortClasses(school.classes);
      if (!school.examTypes.includes(exam)) school.examTypes.push(exam);
      (school.examMarks ??= {})[exam] ??= { full, pass };
      log(state, 'Results uploaded', `${school.name}, ${exam}: ${count} student results`);
      const totalForSchool = state.results.filter((r) => r.schoolId === school.id).length;
      known.set(school.id, { ...school, students: totalForSchool });
      onProgress?.(1);
      return state.results.filter((r) => r.schoolId === school.id && r.exam === exam).length; // earlier uploads included
    });
  },

  saveExcel: async (_school: string, _exam: string, _file: File) => ({ ok: true }),
};

export async function moveOldData(_existing: School[]) {
  return 0;
}
