// The backend. Used by both `npm run dev` and `npm start`.
// Data lives in ./data. A readable copy of each school's Excel files, logo and sign goes to Desktop/ResultPublicPro/Database.
import { byCode, directory, entryFor, searchDirectory } from './shared/directory.mjs';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { randomBytes, randomInt, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { MAX_MARKS, sortClasses, normalizeClass, normalizeDob, normalizeSection, oneStudent, rollKey } from './shared/normalize.js';
import { sameDay } from './shared/bsDate.js';
import { tidySocial } from './shared/social.js';
import { RESULT_TYPES, tidyExamMarks } from './shared/grading.js';

const root = import.meta.dirname;
const DATA = path.resolve(process.env.DATA_DIR || path.join(root, 'data'));
const IMAGES = path.join(DATA, 'images');
fs.mkdirSync(IMAGES, { recursive: true });

function desktop() {
  if (process.env.FILES_DIR) return process.env.FILES_DIR;
  try { // Windows may keep the Desktop inside OneDrive, so ask Windows where it is
    const out = execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders', '/v', 'Desktop'], { encoding: 'utf8', windowsHide: true });
    const dir = /REG_\w+\s+(.+)/.exec(out)[1].trim().replace(/%(\w+)%/g, (_, k) => process.env[k] ?? '');
    if (fs.existsSync(dir)) return path.join(dir, 'ResultPublicPro');
  } catch { /* not Windows */ }
  return path.join(DATA, 'files');
}
export const FILES = desktop();

const db = new DatabaseSync(path.join(DATA, 'results.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS schools (id TEXT PRIMARY KEY, data TEXT NOT NULL, folder TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS results (school_id TEXT, class TEXT, roll_key TEXT, section TEXT, exam TEXT, roll TEXT, name TEXT, dob TEXT, marks TEXT, full REAL, pass REAL,
    total REAL, percentage REAL, passed INTEGER, uploaded INTEGER, PRIMARY KEY (school_id, class, roll_key, section, exam)) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS by_rank ON results (school_id, exam, class, passed, percentage);
  CREATE TABLE IF NOT EXISTS logs (id INTEGER PRIMARY KEY, action TEXT, details TEXT, type TEXT, timestamp INTEGER);
  CREATE TABLE IF NOT EXISTS suggestions (id INTEGER PRIMARY KEY, message TEXT, timestamp INTEGER);
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);`);
const all = (sql, ...v) => db.prepare(sql).all(...v);
const one = (sql, ...v) => db.prepare(sql).get(...v);
const run = (sql, ...v) => db.prepare(sql).run(...v);
const log = (action, details, type = 'success') => run('INSERT INTO logs (action, details, type, timestamp) VALUES (?,?,?,?)', action, details, type, Date.now());

const fail = (status, message, extra) => Object.assign(new Error(message), { status, extra });
const clean = (v, max = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// ---- Sign in. There is no built-in login: the owner makes one on the first start. Only hashes are stored. ----
const hash = (text, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(text, salt, 32).toString('hex')}`;
const same = (text, saved) => { const [salt, h] = saved.split(':'); return timingSafeEqual(Buffer.from(h, 'hex'), scryptSync(text, salt, 32)); };
export const setSetting = (key, value) => run('INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, value);
const setting = (key) => one('SELECT value FROM settings WHERE key=?', key)?.value;
const ready = () => setting('setup') === '1'; // a login from before this setup existed does not count
// Shown only where the site was started, so a stranger who opens /admin first cannot take the site over.
export const setupKey = Array.from({ length: 8 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join('');
export const setupNotice = () => ready() ? '' : `\nNo admin login yet. Open /admin and use this setup code: ${setupKey}\n`;
export const resetLogin = () => run("DELETE FROM settings WHERE key IN ('setup','username','password','code')");
export const MIN_PASSWORD = 10;
export function setPassword(text) { if (!ready()) return false; setSetting('password', hash(text.trim())); return true; }

// The look of the public website, chosen in the admin panel.
const LOOKS = ['hills', 'ink', 'blue'];
const social = () => JSON.parse(setting('social') || '{"whatsapp":"9779763667441"}');
function saveSocial(b) {
  const out = tidySocial(b);
  setSetting('social', JSON.stringify(out)); log('Contact links changed', Object.keys(out).join(', ') || 'None');
  return look();
}
const look = () => ({ look: setting('look') || LOOKS[0], social: social() });
function saveLook(b) {
  if (!LOOKS.includes(b.look)) throw fail(400, 'Please choose one of the looks.');
  setSetting('look', b.look); log('Website look changed', { hills: 'Hills', ink: 'Ink and stamp', blue: 'School blue' }[b.look]);
  return look();
}

const sessions = new Map(), tries = new Map();
const HOUR = 36e5;
// Counts wrong tries. shortcut: kept in memory, which is right for one server
function attempts(key, limit, message = 'Too many wrong tries. Please try again after 15 minutes.') {
  let t = tries.get(key);
  if (!t || t.until < Date.now()) { if (tries.size > 20000) tries.clear(); tries.set(key, t = { n: 0, until: Date.now() + HOUR / 4 }); }
  if (t.n >= limit) throw fail(429, message);
  return t;
}
const newSession = () => { const token = randomBytes(32).toString('hex'); sessions.set(token, Date.now() + 12 * HOUR); return { token }; };
function setup(b, ip) {
  if (ready()) throw fail(409, 'The admin login is already made. Please log in.');
  const mine = attempts(`setup ${ip}`, 10), all = attempts('setup', 100);
  const key = clean(b.key).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (key.length !== setupKey.length || !timingSafeEqual(Buffer.from(key), Buffer.from(setupKey))) { mine.n++; all.n++; throw fail(401, 'That setup code is not right. It is shown in the window where the site was started.'); }
  const user = clean(b.user, 40), pass = String(b.pass ?? '').trim(), code = String(b.code ?? '').trim();
  if (user.length < 3) throw fail(400, 'Use at least 3 characters for the username.');
  if (pass.length < MIN_PASSWORD || pass.length > 200) throw fail(400, `Use at least ${MIN_PASSWORD} characters for the password.`);
  if (pass.toLowerCase().includes(user.toLowerCase())) throw fail(400, 'The password must not contain the username.');
  if (!/^\d{6,12}$/.test(code)) throw fail(400, 'The security code must be 6 to 12 digits.');
  const saved = [hash(pass), hash(code)];
  db.exec('BEGIN');
  try { setSetting('username', user); setSetting('password', saved[0]); setSetting('code', saved[1]); setSetting('setup', '1'); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
  log('Admin login made', user);
  return newSession();
}
function login(body, ip) {
  if (!ready()) throw fail(409, 'Make the admin login first.', { needSetup: true });
  const t = attempts(`login ${ip}`, 10);
  const needCode = t.n >= 3;
  t.n++;
  const ok = same(String(body.pass ?? '').trim(), setting('password')) && clean(body.user) === setting('username'); // password first, so the time taken does not give the username away
  if (needCode && !same(String(body.code ?? '').trim(), setting('code'))) throw fail(401, 'Wrong security code.', { needCode: true });
  if (!ok) throw fail(401, 'Incorrect username or password.', { needCode: t.n >= 3 });
  tries.delete(`login ${ip}`);
  return newSession();
}
const tokenOf = (req) => (req.headers.authorization || '').replace('Bearer ', '');
function needAdmin(req) { if (!(sessions.get(tokenOf(req)) > Date.now())) throw fail(401, 'Please log in again.'); }

// ---- Schools ----
const TEXT = ['name', 'district', 'address', 'phone', 'email', 'tagline'];
const PICTURES = { logoUrl: 'Logo', bgImageUrl: 'Background', principalSignatureUrl: 'Principal sign', stampUrl: 'School stamp', customTemplateUrl: 'Marksheet format' };
const schoolRow = (id) => { const r = one('SELECT * FROM schools WHERE id=?', id); if (!r) throw fail(404, 'This school was removed. Please choose again.'); return { ...JSON.parse(r.data), id: r.id }; };

function savePicture(v) {
  if (!v) return undefined;
  if (/^\/images\/[\w-]+\.(png|jpg|webp)$/.test(v)) return fs.existsSync(path.join(IMAGES, path.basename(v))) ? v : undefined; // replaced from another window
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(v);
  if (!m) throw fail(400, 'Please choose a PNG or JPG picture.');
  const name = `${randomUUID()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  fs.writeFileSync(path.join(IMAGES, name), Buffer.from(m[2], 'base64'));
  return `/images/${name}`;
}
// The public never gets the list of schools, only the few that match what was typed.
const MIN_SEARCH = 3, brief = (s) => ({ id: s.id, name: s.name, district: s.district, address: s.address, logoUrl: s.logoUrl });
function searchSchools(q, ip) {
  const words = clean(q, 80).toLowerCase().split(' ').filter(Boolean), typed = words.join(' ');
  if (words.join('').length < MIN_SEARCH) return [];
  attempts(`search ${ip}`, 1500, 'Too many searches. Please try again after 15 minutes.').n++;
  const saved = all('SELECT * FROM schools').map(r => ({ ...JSON.parse(r.data), id: r.id }));
  return searchDirectory(saved, typed, brief);
}
const lists = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [clean(k, 20), [...new Set((v || []).map((x) => clean(x, 60)).filter(Boolean))]]).filter(([, v]) => v.length));

function saveSchool(id, b) {
  if (!/^[\w-]{1,64}$/.test(id)) throw fail(400, 'Bad school id.');
  const s = Object.fromEntries(TEXT.map((k) => [k, clean(b[k])]));
  if (!s.name || !s.district) throw fail(400, 'School name and district are required.');
  if (b.directoryId) {
    if (!byCode.has(b.directoryId)) throw fail(400, 'Unknown directory entry.');
    if (one("SELECT 1 FROM schools WHERE id<>? AND json_extract(data, '$.directoryId')=?", id, b.directoryId))
      throw fail(409, 'This directory entry is already linked. Edit the saved school instead.');
    s.directoryId = b.directoryId;
  }
  const place = (x) => [x.name, x.district, x.address].join('|').toLowerCase();
  if (all('SELECT data FROM schools WHERE id<>?', id).some((r) => place(JSON.parse(r.data)) === place(s))) throw fail(409, 'Another school has this name and place. Write a fuller address, so parents can tell them apart.');
  s.themeColor = /^#[0-9a-f]{6}$/i.test(b.themeColor) ? b.themeColor : '#2563eb';
  s.marksheetTemplate = ['CLASSIC', 'MODERN', 'FORMAL', 'CUSTOM'].includes(b.marksheetTemplate) ? b.marksheetTemplate : 'CLASSIC';
  s.resultType = RESULT_TYPES.some((t) => t.id === b.resultType) ? b.resultType : 'PERCENT';
  const logo = byCode.get(s.directoryId)?.logoUrl;
  for (const k of Object.keys(PICTURES)) {
    if (k === 'logoUrl' && logo && b[k] === logo) continue;
    s[k] = savePicture(b[k]);
  }
  if (logo && b.logoUrl === logo) {
    const mime = path.extname(logo).slice(1).replace('jpg', 'jpeg');
    s.logoUrl = savePicture('data:image/' + mime + ';base64,' + fs.readFileSync(path.join(root, 'public', logo), 'base64'));
  }
  s.classes = (b.classes || []).map((c) => clean(c, 20)).filter(Boolean); s.sections = lists(b.sections);
  // a form opened before an upload does not know the new classes; one with results always stays open to parents
  for (const r of all('SELECT DISTINCT class, section FROM results WHERE school_id=? ORDER BY section', id)) { s.classes.push(r.class); if (r.section) s.sections[r.class] = [...new Set([...(s.sections[r.class] || []), r.section])]; }
  s.classes = sortClasses(new Set(s.classes)); s.optionalSubjects = lists(b.optionalSubjects);
  s.examTypes = [...new Set((b.examTypes || []).map((e) => clean(e, 60)).filter(Boolean).concat(all('SELECT DISTINCT exam FROM results WHERE school_id=?', id).map((r) => r.exam)))];
  s.examMarks = tidyExamMarks(b.examMarks, s.examTypes);
  const old = one('SELECT data FROM schools WHERE id=?', id), isNew = !old, before = old ? JSON.parse(old.data) : {};
  run('INSERT INTO schools (id, data, created) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data', id, JSON.stringify(s), Date.now());
  for (const k of Object.keys(PICTURES)) if (before[k] && before[k] !== s[k]) fs.rmSync(path.join(IMAGES, path.basename(before[k])), { force: true }); // a replaced sign must not stay public
  log(isNew ? 'School added' : 'School updated', s.name);
  later(() => syncFolder(id));
  return { ...s, id };
}

// ---- Results ----
export function grade(marks, full, pass) {
  let total = 0, n = 0, failed = false;
  for (const m of Object.values(marks)) { n++; if (typeof m === 'number') { total += m; if (m < pass) failed = true; } else failed = true; } // ABS and F count as 0
  return { total: Math.round(total * 100) / 100, percentage: n ? Math.min(100, Math.round((total / (n * full)) * 10000) / 100) : 0, passed: failed ? 0 : 1 };
}

function saveResults(b) {
  const school = schoolRow(b.schoolId), typed = clean(b.exam, 60), exam = school.examTypes.find((e) => e.toLowerCase() === typed.toLowerCase()) || typed, full = Number(b.full), pass = Number(b.pass);
  if (!exam) throw fail(400, 'Please choose the exam.');
  if (!Array.isArray(b.rows)) throw fail(400, 'Bad request.');
  if (!(full > 0 && full <= MAX_MARKS)) throw fail(400, `Full marks must be between 1 and ${MAX_MARKS}.`);
  if (!(pass >= 0 && pass <= full)) throw fail(400, 'Pass marks must be between 0 and the full marks.');
  const put = db.prepare('INSERT OR REPLACE INTO results VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'), moved = db.prepare("DELETE FROM results WHERE school_id=? AND class=? AND roll_key=? AND exam=? AND dob=? AND dob<>'' AND name=? AND section<>? AND (section='' OR ?='')"),
    other = db.prepare("SELECT name FROM results WHERE school_id=? AND class=? AND roll_key=? AND exam=? AND section=? AND name<>? AND (dob<>? OR dob='')"),
    now = one('SELECT MIN(uploaded) at FROM results WHERE school_id=? AND exam=?', school.id, exam).at || Date.now(), found = {};
  db.exec('BEGIN');
  try {
    if (b.replace) run('DELETE FROM results WHERE school_id=? AND exam=?', school.id, exam); // sent with the first part only; a refused file keeps the old results
    for (const r of b.rows) {
      const cls = normalizeClass(r.class), section = normalizeSection(r.section) || cls.section.slice(0, 20), key = rollKey(r.roll);
      if (!cls.name || !key) continue;
      const marks = Object.fromEntries(Object.entries(r.marks || {}).map(([k, v]) => [clean(k, 60), typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) / 100 : v === 'F' ? 'F' : 'ABS']));
      if (!Object.keys(marks).length) continue; // nothing to pass or fail
      const wrong = Object.entries(marks).find(([, m]) => m < 0 || m > full);
      if (wrong) throw fail(400, `Nothing from this part was saved. ${wrong[0]} for roll ${clean(r.roll, 30)} is ${wrong[1]}. Marks must be between 0 and ${full}.`);
      const g = grade(marks, full, pass), dob = normalizeDob(r.dob), name = clean(r.name, 120);
      moved.run(school.id, cls.name, key, exam, dob, name, section, section); // the same student, uploaded once with a section and once without
      const taken = other.get(school.id, cls.name, key, exam, section, name, dob);
      if (taken) throw fail(409, `Nothing from this part was saved. Roll ${clean(r.roll, 30)} in class ${cls.name}${section && ` ${section}`} is already ${taken.name || 'another student'}, and this file gives it to ${name || 'someone else'}. ${section ? 'Check the roll numbers.' : 'If they are in different sections, add a Section column to the file.'} If you corrected both the name and the birth date, delete this exam first.`);
      put.run(school.id, cls.name, key, section, exam, clean(r.roll, 30), name, dob, JSON.stringify(marks), full, pass, g.total, g.percentage, g.passed, now);
      (found[cls.name] ??= new Set()).add(section);
    }
    // Classes and sections in the file join the school, so parents can always pick them.
    for (const [c, set] of Object.entries(found)) {
      if (!school.classes.includes(c)) school.classes.push(c);
      const names = [...new Set([...(school.sections[c] || []), ...set])].filter(Boolean).sort();
      if (names.length) school.sections[c] = names;
    }
    school.classes = sortClasses(school.classes);
    if (!school.examTypes.includes(exam)) school.examTypes.push(exam);
    (school.examMarks ??= {})[exam] ??= { full, pass };
    const { id, ...data } = school;
    run('UPDATE schools SET data=? WHERE id=?', JSON.stringify(data), id);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  if (b.last) { log('Results uploaded', `${school.name}, ${exam}: ${Number(b.count) || b.rows.length} student results`); backupSoon(); }
  return { ok: true, total: one('SELECT COUNT(*) n FROM results WHERE school_id=? AND exam=?', school.id, exam).n };
}

function findResults(b, ip) {
  const cls = normalizeClass(b.class).name, key = rollKey(b.roll), section = normalizeSection(b.section), dob = normalizeDob(b.dob);
  if (!cls || !key) throw fail(400, 'Please choose the class and write the roll number.');
  if (!dob) throw fail(400, 'Please write the date of birth as year-month-day, for example 2065-04-12.');
  const school = schoolRow(String(b.schoolId)); // first, so made-up schools cannot fill the list of tries
  const wide = attempts(`all ${ip}`, 3000), t = attempts(`${ip} ${school.id} ${cls} ${key}`, 8); // many families share one mobile network
  const days = sameDay(dob);
  const rows = oneStudent(all(`SELECT * FROM results WHERE school_id=? AND class=? AND roll_key=? AND dob IN (${days.map(() => '?')}) ORDER BY uploaded DESC`, school.id, cls, key, ...days), section);
  if (!rows) throw fail(409, 'More than one student matches. Please choose the section too.');
  if (!rows.length) {
    t.n++; wide.n++;
    const inClass = all('SELECT section FROM results WHERE school_id=? AND class=? AND roll_key=?', school.id, cls, key).filter((r) => !section || !r.section || r.section === section);
    const where = `${/^\d/.test(cls) ? `class ${cls}` : cls}${section ? ` section ${section}` : ''}`;
    throw fail(404, inClass.length ? 'The date of birth does not match the school record. Please check the year, month and day.' : one('SELECT 1 FROM results WHERE school_id=? AND class=?', school.id, cls) ? `Roll number ${clean(b.roll, 20)} was not found in ${where}. Please check the roll number${section ? ' and section' : ''}.` : `The result of ${where} is not published yet.`);
  }
  return { school, results: rows.map((r) => ({
    id: `${r.exam}`, schoolId: school.id, examType: r.exam, name: r.name, roll: r.roll, class: r.class, section: r.section, dob, marks: JSON.parse(r.marks), fullMarks: r.full, passMarks: r.pass,
    totalMarks: r.total, percentage: r.percentage, status: r.passed ? 'PASS' : 'FAIL', uploadedAt: r.uploaded,
    // Students who passed everything come first, then by percentage. Equal marks share a position, so it is never 0.
    rank: 1 + one('SELECT COUNT(*) n FROM results WHERE school_id=? AND exam=? AND class=? AND (passed>? OR (passed=? AND percentage>?))', school.id, r.exam, r.class, r.passed, r.passed, r.percentage).n,
    classTotal: one('SELECT COUNT(*) n FROM results WHERE school_id=? AND exam=? AND class=?', school.id, r.exam, r.class).n,
    ...(r.section && { sectionRank: 1 + one('SELECT COUNT(*) n FROM results WHERE school_id=? AND exam=? AND class=? AND section=? AND (passed>? OR (passed=? AND percentage>?))', school.id, r.exam, r.class, r.section, r.passed, r.passed, r.percentage).n,
      sectionTotal: one('SELECT COUNT(*) n FROM results WHERE school_id=? AND exam=? AND class=? AND section=?', school.id, r.exam, r.class, r.section).n }),
  })) };
}

function overview() {
  const per = Object.fromEntries(all('SELECT school_id id, COUNT(*) n, MAX(uploaded) at FROM results GROUP BY school_id').map((r) => [r.id, r]));
  const schools = all('SELECT * FROM schools ORDER BY created DESC').map((r) => ({ ...JSON.parse(r.data), id: r.id, created: r.created, students: per[r.id]?.n || 0, lastUpload: per[r.id]?.at || 0 }));
  return { schools, exams: all('SELECT school_id schoolId, exam, COUNT(*) students, SUM(passed) passed, MAX(uploaded) at, MAX(full) AS full, MAX(pass) AS pass FROM results GROUP BY school_id, exam ORDER BY at DESC'),
    logs: all('SELECT * FROM logs ORDER BY id DESC LIMIT 50'), suggestions: all('SELECT * FROM suggestions ORDER BY id DESC LIMIT 200') };
}

// ---- Copies on the Desktop. One at a time; a locked or full disk never blocks the website. ----
let work = Promise.resolve();
const later = (job) => { work = work.then(job).catch((e) => console.error('Desktop copy failed:', e.message)); return work; };
export const safeName = (s) => String(s).replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100).replace(/[. ]+$/, '').replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, '$1 school') || 'School';
const size = (f) => fsp.stat(f).then((s) => s.size, () => -1);

async function syncFolder(id) {
  const s = schoolRow(id), old = one('SELECT folder FROM schools WHERE id=?', id).folder, base = path.join(FILES, 'Database');
  let folder = safeName(s.name);
  // A folder of that name that belongs to another school, or was here before this app, is left alone.
  if (folder !== old && (one('SELECT 1 FROM schools WHERE folder=? AND id<>?', folder, id) || fs.existsSync(path.join(base, folder)))) folder = `${folder} (${id.slice(0, 6)})`;
  const dir = path.join(base, folder);
  if (old && old !== folder) await fsp.rename(path.join(base, old), dir).catch(() => {});
  await fsp.mkdir(path.join(dir, 'Excel'), { recursive: true });
  run('UPDATE schools SET folder=? WHERE id=?', folder, id);
  const there = await fsp.readdir(dir);
  for (const [k, label] of Object.entries(PICTURES)) {
    const want = s[k] && `${label}${path.extname(s[k])}`;
    for (const f of there) if (path.parse(f).name === label && f !== want) await fsp.rm(path.join(dir, f), { force: true });
    const from = want && path.join(IMAGES, path.basename(s[k]));
    if (want && await size(from) !== await size(path.join(dir, want))) await fsp.copyFile(from, path.join(dir, want));
  }
  await fsp.writeFile(path.join(dir, 'Details.txt'), `\ufeffSchool: ${s.name}\r\nDistrict: ${s.district}\r\nAddress: ${s.address || '-'}\r\nPhone: ${s.phone || '-'}\r\nEmail: ${s.email || '-'}\r\nClasses: ${s.classes.join(', ') || '-'}\r\n`);
  backupSoon();
  return dir;
}
let timer;
// One clean copy of the whole database a day, never the live file, which syncing could damage. Deleting first makes its own copy, which later uploads do not replace.
// shortcut: old copies are never removed, delete some by hand if the disk fills
async function backup(suffix = '') {
  const dir = path.join(FILES, 'Backup'), to = path.join(dir, `results-${new Date().toLocaleDateString('en-CA')}${suffix}.sqlite`);
  await fsp.mkdir(dir, { recursive: true });
  await fsp.rm(`${to}.new`, { force: true });
  await fsp.cp(IMAGES, path.join(dir, 'images'), { recursive: true, force: false });
  db.prepare('VACUUM INTO ?').run(`${to}.new`);
  await fsp.rename(`${to}.new`, to);
}
function backupSoon() {
  clearTimeout(timer);
  timer = setTimeout(() => later(() => backup()), 5000);
  timer.unref();
}
async function backupBeforeDelete() {
  await work;
  try { await backup(`-before-delete-${Date.now()}`); } catch (e) { console.error('Backup failed:', e.message); throw fail(500, 'Nothing was deleted, because the backup copy could not be made. Check the disk space and the Backup folder, then try again.'); }
}

async function saveExcel(req, q) {
  const school = schoolRow(q.get('school')), ext = path.extname(q.get('name') || '').toLowerCase();
  if (!['.xlsx', '.xls', '.csv'].includes(ext)) throw fail(400, 'Please choose an Excel or CSV file.');
  const body = await read(req, 100e6); let folder = '';
  await later(async () => {
    const dir = await syncFolder(school.id), now = new Date();
    const stamp = `${now.toLocaleDateString('en-CA')} ${now.toTimeString().slice(0, 8).replaceAll(':', '')}`;
    await fsp.writeFile(path.join(dir, 'Excel', `${safeName(q.get('exam') || 'Result')} - ${stamp} - ${safeName(path.parse(q.get('name')).name)}${ext}`), body);
    folder = path.join(dir, 'Excel');
  });
  return { ok: true, folder }; // empty when the copy failed
}

// ---- Web ----
async function read(req, max) {
  const parts = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > max) throw fail(413, 'That file is too large.'); parts.push(c); }
  return Buffer.concat(parts);
}
const json = async (req, max = 60e6) => { try { return JSON.parse((await read(req, max)).toString() || '{}') ?? {}; } catch (e) { throw e.status ? e : fail(400, 'Bad request.'); } };

// One IPv6 home or phone owns a whole /64 of addresses, so the limits count that as one visitor.
export const visitor = (ip = '') => { const a = ip.replace(/^::ffff:(?=\d+\.)/i, ''); return a.includes(':') ? a.split('::')[0].split(':').slice(0, 4).join(':') : a; };
async function route(req, url) {
  const p = url.pathname, m = req.method, ip = visitor((process.env.TRUST_PROXY && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress);
  if (p === '/api/schools' && m === 'GET') return searchSchools(url.searchParams.get('q'), ip);
  let schoolId = /^\/api\/schools\/([\w-]{1,64})$/.exec(p)?.[1];
  if (schoolId && m === 'GET') {
    if (schoolId.startsWith('listing-')) {
      const entry = byCode.get(schoolId.slice('listing-'.length));
      const linked = entry && all('SELECT * FROM schools').map((r) => ({ ...JSON.parse(r.data), id: r.id })).filter((s) => entryFor(s) === entry).sort((a, b) => !!b.directoryId - !!a.directoryId)[0];
      if (linked) schoolId = linked.id; // an old link to the listing opens the school that has the results
      else if (entry) return { ...brief(entry), id: schoolId, directoryId: entry.directoryId, directoryOnly: true, classes: [], sections: {}, students: 0 };
    }
    const s = schoolRow(schoolId);
    const students = one('SELECT COUNT(*) n FROM results WHERE school_id=?', s.id).n;
    return { ...brief(s), tagline: s.tagline, bgImageUrl: s.bgImageUrl, classes: s.classes, sections: s.sections, students };
  }
  if (p === '/api/look' && m === 'GET') return look();
  if (p === '/api/result' && m === 'POST') return findResults(await json(req, 5000), ip);
  if (p === '/api/suggestions' && m === 'POST') {
    const text = clean((await json(req, 10000)).message, 1000), t = attempts(`idea ${ip}`, 10);
    if (!text) throw fail(400, 'Please write something first.');
    t.n++; run('INSERT INTO suggestions (message, timestamp) VALUES (?,?)', text, Date.now());
    return { ok: true };
  }
  if (p === '/api/setup' && m === 'GET') return { needed: !ready() };
  if (p === '/api/setup' && m === 'POST') return setup(await json(req, 5000), ip);
  if (p === '/api/login' && m === 'POST') return login(await json(req, 5000), ip);
  if (p.startsWith('/api/admin')) {
    needAdmin(req);
    if (p === '/api/admin/directory' && m === 'GET') return directory;
    if (p === '/api/admin' && m === 'GET') return overview();
    if (p === '/api/admin/logout' && m === 'POST') { sessions.delete(tokenOf(req)); return { ok: true }; }
    if (p === '/api/admin/social' && m === 'PUT') return saveSocial(await json(req, 5000));
    if (p === '/api/admin/look' && m === 'PUT') return saveLook(await json(req, 1000));
    if (p === '/api/admin/results' && m === 'POST') { const b = await json(req); if (b.replace) await backupBeforeDelete(); return saveResults(b); }
    if (p === '/api/admin/excel' && m === 'POST') return saveExcel(req, url.searchParams);
    const id = /^\/api\/admin\/schools\/([\w-]+)$/.exec(p)?.[1];
    if (id && m === 'PUT') return saveSchool(id, await json(req));
    if (id && m === 'DELETE') { const s = schoolRow(id); await backupBeforeDelete(); run('DELETE FROM results WHERE school_id=?', id); run('DELETE FROM schools WHERE id=?', id); for (const k of Object.keys(PICTURES)) if (s[k]) fs.rmSync(path.join(IMAGES, path.basename(s[k])), { force: true }); log('School deleted', s.name, 'warning'); return { ok: true }; }
    if (p === '/api/admin/exam' && m === 'DELETE') { const s = schoolRow(url.searchParams.get('school')), exam = url.searchParams.get('exam'); await backupBeforeDelete(); run('DELETE FROM results WHERE school_id=? AND exam=?', s.id, exam); log('Results deleted', `${s.name}, ${exam}`, 'warning'); return { ok: true }; }
  }
  throw fail(404, 'Not found.');
}

export async function api(req, res, next) {
  let url; try { url = new URL(req.url, 'http://x'); } catch { res.statusCode = 400; return res.end(); }
  if (url.pathname.startsWith('/images/')) {
    const name = /^\/images\/([\w-]+\.(png|jpg|webp))$/.exec(url.pathname);
    const file = name && path.join(IMAGES, name[1]);
    if (!file || !fs.existsSync(file)) { res.statusCode = 404; return res.end(); }
    res.writeHead(200, { 'Content-Type': `image/${name[2] === 'jpg' ? 'jpeg' : name[2]}`, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
    return fs.createReadStream(file).on('error', () => res.destroy()).pipe(res); // deleted a moment ago
  }
  if (!url.pathname.startsWith('/api/') && url.pathname !== '/api') return next();
  let status = 200, body;
  try { body = await route(req, url); } catch (e) {
    status = e.status || 500; body = { message: e.status ? e.message : 'Something went wrong. Please try again.', ...e.extra };
    if (!e.status) console.error(e);
    req.resume?.();
  }
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
export const closeDb = () => work.then(() => db.close());
