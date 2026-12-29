// npm test: checks the backend on a throwaway database.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import test, { after } from 'node:test';
import { DatabaseSync } from 'node:sqlite';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'results-'));
process.env.DATA_DIR = path.join(tmp, 'data'); process.env.FILES_DIR = path.join(tmp, 'desk');
fs.mkdirSync(path.join(tmp, 'desk/Database/Taken School'), { recursive: true });
const { api, closeDb, resetLogin, setPassword, setupKey } = await import('./api.mjs');
const me = { user: 'office', pass: 'test-only-pass-1', code: '482913' };
const server = http.createServer((q, r) => api(q, r, () => r.end('page'))); await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`; let token;
after(async () => { server.close(); server.closeAllConnections(); await closeDb(); fs.rmSync(tmp, { recursive: true, force: true }); });
const call = async (method, url, body, auth = token) => { const r = await fetch(base + url, { method, headers: { ...(auth && { Authorization: `Bearer ${auth}` }) }, body: Buffer.isBuffer(body) ? body : body && JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) }; };
const { normalizeClass } = await import('./shared/normalize.js');
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const find = (o) => call('POST', '/api/result', { schoolId: 's1', class: '10', roll: '1', dob: '2066-01-05', section: '', ...o }, null);

test('admin is closed without login', async () => { for (const [m, u] of [['GET', '/api/admin'], ['PUT', '/api/admin/schools/x'], ['DELETE', '/api/admin/schools/x'], ['POST', '/api/admin/results'], ['POST', '/api/admin/excel']]) assert.equal((await call(m, u, m === 'GET' ? undefined : {})).status, 401); });
test('first start: only the setup code makes a login, and only once', async () => {
  const make = (o) => call('POST', '/api/setup', { key: setupKey, ...me, ...o }, null);
  assert.equal((await call('GET', '/api/setup', undefined, null)).body.needed, true);
  assert.equal(setPassword('some-other-pass'), false); assert.equal((await call('POST', '/api/login', me, null)).status, 409);
  assert.equal((await make({ key: '' })).status, 401); assert.equal((await make({ key: 'AAAAAAAA' })).status, 401);
  for (const bad of [{ user: 'x' }, { pass: 'short' }, { pass: 'my-office-2026' }, { code: '1234' }, { code: 'abcdef' }]) assert.equal((await make(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await call('GET', '/api/setup', undefined, null)).body.needed, true, 'a refused try saves nothing');
  const ok = await make({ key: setupKey.toLowerCase() }); assert.equal(ok.status, 200); assert.equal((await call('GET', '/api/admin', undefined, ok.body.token)).status, 200);
  assert.equal((await call('GET', '/api/setup', undefined, null)).body.needed, false); assert.equal((await make({ user: 'stranger' })).status, 409);
});
test('three wrong passwords ask for the security code', async () => {
  let r; for (let i = 0; i < 3; i++) r = await call('POST', '/api/login', { user: me.user, pass: 'x' });
  assert.equal(r.body.needCode, true); assert.equal((await call('POST', '/api/login', { user: me.user, pass: me.pass })).status, 401);
  r = await call('POST', '/api/login', me); assert.equal(r.status, 200); token = r.body.token;
});
test('school saves, pictures become files, Desktop folder is made', async () => {
  const r = await call('PUT', '/api/admin/schools/s1', { name: 'Himalaya / School', district: 'Kaski', classes: ['10'], sections: { 10: ['A'] }, logoUrl: PNG, principalSignatureUrl: PNG });
  assert.equal(r.status, 200); assert.match(r.body.logoUrl, /^\/images\//); assert.equal(r.body.stampUrl, undefined);
  assert.equal((await call('PUT', '/api/admin/schools/s2', { name: 'x' })).status, 400);
  assert.equal((await call('PUT', '/api/admin/schools/s2', { name: 'x', district: 'y', logoUrl: 'data:image/svg+xml;base64,AAAA' })).status, 400);
  const pub = (await call('GET', '/api/schools?q=himalaya', undefined, null)).body[0]; assert.equal(pub.name, 'Himalaya / School'); assert.ok(!('principalSignatureUrl' in pub));
  assert.equal((await call('POST', '/api/admin/excel?school=s1&exam=Final&name=a.xlsx', Buffer.from('file'))).status, 200);
  const dir = path.join(tmp, 'desk/Database/Himalaya School'); assert.deepEqual(fs.readdirSync(dir).sort(), ['Details.txt', 'Excel', 'Logo.png', 'Principal sign.png']); assert.equal(fs.readdirSync(path.join(dir, 'Excel')).length, 1);
  await call('PUT', '/api/admin/schools/s3', { name: 'Taken School', district: 'Kaski' }); await call('POST', '/api/admin/excel?school=s3&exam=F&name=a.csv', Buffer.from('x'));
  assert.deepEqual(fs.readdirSync(path.join(tmp, 'desk/Database/Taken School')), [], 'a folder that was already there is not touched');
});
test('results: any date, BS or AD, rank from 1, ABS, sections', async () => {
  const rows = [{ name: 'A', roll: '01', class: 'Class 10', section: 'a', dob: '05/01/2066', marks: { Mathemetics: 80, Nepali: 90 } }, { name: 'B', roll: 2, class: 10, section: 'A', dob: '2010-05-06', marks: { Mathemetics: 95, Nepali: 'ABS' } },
    { name: 'C', roll: 3, class: 'X', section: 'A', dob: '2066-01-07', marks: { Mathemetics: 80, Nepali: 90 } }, { name: 'D', roll: 1, class: 10, section: 'B', dob: '2066-01-05', marks: { Mathemetics: 30, Nepali: 60 } }];
  assert.equal((await call('POST', '/api/admin/results', { schoolId: 's1', exam: 'Final', full: 100, pass: 35, rows, last: true })).status, 200);
  assert.equal((await find({})).status, 409);
  for (const dob of ['2066-01-05', '05-01-2066', '5/1/2066', '2066/01/05']) assert.equal((await find({ section: 'A', dob })).status, 200, dob);
  const a = (await find({ section: 'A' })).body.results[0]; assert.deepEqual([a.rank, a.classTotal, a.percentage, a.status], [1, 4, 85, 'PASS']); assert.ok(a.sectionTotal >= 1 && a.sectionTotal <= a.classTotal && a.sectionRank === 1); assert.ok('Mathemetics' in a.marks);
  const c = (await find({ roll: '3', dob: '2066-01-07' })).body.results[0]; assert.equal(c.rank, 1);
  const b = (await find({ roll: '2', dob: '2067-01-23' })).body.results[0]; assert.deepEqual([b.name, b.rank, b.percentage, b.status, b.marks.Nepali], ['B', 3, 47.5, 'FAIL', 'ABS']);
  assert.equal((await find({ section: 'A', dob: '2066-01-06' })).status, 404); assert.equal((await find({ roll: '0', dob: '' })).status, 400);
  assert.deepEqual((await call('GET', '/api/schools/s1', undefined, null)).body.sections, { 10: ['A', 'B'] });
  await call('POST', '/api/admin/results', { schoolId: 's1', exam: 'Final', full: 100, pass: 35, rows: [{ roll: 1, class: 'KG', marks: { A: 50 } }, { roll: 1, class: 3, marks: { A: 50 } }] });
  assert.deepEqual((await call('GET', '/api/schools/s1', undefined, null)).body.classes, ['KG', '3', '10']);
  assert.equal((await call('POST', '/api/admin/results', { schoolId: 's1', exam: 'Test', full: 25, pass: 30, rows })).status, 400);
});
test('wrong tries are limited for that student only', async () => { let r; for (let i = 0; i < 9; i++) r = await find({ roll: '77' }); assert.equal(r.status, 429); assert.equal((await find({ section: 'A' })).status, 200); });
test('the website look: public to read, admin to change', async () => {
  assert.equal((await call('GET', '/api/look', undefined, null)).body.look, 'hills');
  assert.equal((await call('PUT', '/api/admin/look', { look: 'ink' }, null)).status, 401); assert.equal((await call('PUT', '/api/admin/look', { look: 'x' })).status, 400);
  assert.equal((await call('PUT', '/api/admin/look', { look: 'blue' })).status, 200); assert.equal((await call('GET', '/api/look', undefined, null)).body.look, 'blue');
});
test('schools are only found by searching', async () => {
  const q = async (s) => (await call('GET', `/api/schools${s}`, undefined, null)).body;
  assert.deepEqual(await q(''), []); assert.deepEqual(await q('?q=hi'), []); assert.deepEqual(await q('?q=%20%20%20'), []); assert.deepEqual(await q('?q=zzz'), []);
  assert.equal((await q('?q=kaski%20himal'))[0].id, 's1'); assert.deepEqual(Object.keys((await q('?q=himalaya'))[0]).sort(), ['address', 'district', 'id', 'logoUrl', 'name']);
  for (let i = 0; i < 9; i++) await call('PUT', `/api/admin/schools/many${i}`, { name: `Many ${i}`, district: 'Gulmi' }); assert.equal((await q('?q=many')).length, 8);
  for (let i = 0; i < 9; i++) await call('DELETE', `/api/admin/schools/many${i}`); assert.equal((await call('GET', '/api/schools/nope', undefined, null)).status, 404);
});
test('Nawalpur directory stays separate from saved schools and results', async () => {
  const url = '/api/admin/directory';
  assert.equal((await call('GET', url, undefined, null)).status, 401);
  const rows = (await call('GET', url)).body;
  assert.equal(new Set(rows.map(r => r.town)).size, 8);
  assert.equal(new Set(rows.map(r => r.directoryId)).size, rows.length);
  const search = async q => (await call('GET', '/api/schools?q=' + encodeURIComponent(q), undefined, null)).body;
  const entry = rows.find(r => r.directoryId === '480010014');
  assert.ok(entry.logoUrl);
  assert.equal((await search('academy kawaswoti danda'))[0].directoryOnly, true);
  assert.equal((await search('कावासोती academy danda'))[0].directoryId, entry.directoryId);
  assert.equal((await search('nawalparasi')).length, 8);
  const saved = await call('PUT', '/api/admin/schools/academy', { ...entry, name: 'Test Academy' });
  assert.equal(saved.status, 200);
  assert.match(saved.body.logoUrl, /^\/images\//);
  assert.equal((await call('PUT', '/api/admin/schools/other', entry)).status, 409);
  assert.deepEqual((await search(entry.directoryId)).map(s => s.id), ['academy']);
  assert.deepEqual((await search('Nawalpur Academy Danda')).map(s => s.id), ['academy']);
  await call('DELETE', '/api/admin/schools/academy');
  assert.equal((await search(entry.directoryId))[0].directoryOnly, true);
});
test('contact links: checked, tidied and public', async () => {
  const put = (b, t) => call('PUT', '/api/admin/social', b, t); assert.equal((await put({}, null)).status, 401);
  for (const bad of [{ facebook: 'https://evil.example/facebook.com' }, { facebook: 'https://facebook.com.evil.example' }, { instagram: 'javascript:alert(1)' }, { whatsapp: '12' }]) assert.equal((await put(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await put({ whatsapp: '+977 980-0000000', facebook: 'www.facebook.com/school', youtube: '' })).status, 200);
  assert.deepEqual((await call('GET', '/api/look', undefined, null)).body.social, { whatsapp: '9779800000000', facebook: 'https://www.facebook.com/school' });
});
test('Gaindakot is found however it is spelled', async () => {
  for (const q of ['Gaindakot', 'Gaidakot', 'गैंडाकोट', 'गैँडाकोट', 'गैडाकोट']) assert.ok((await call('GET', `/api/schools?q=${encodeURIComponent(q)}`, undefined, null)).body.length > 0, q);
});
test('one bad address does not stop the server', async () => {
  const status = await new Promise((ok, no) => http.get({ port: server.address().port, path: '//' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', no)); assert.equal(status, 400);
  assert.equal((await call('GET', '/api/look', undefined, null)).status, 200);
});
test('a student uploaded again with a section replaces the old row; another student with that roll stays', async () => {
  const up = (rows) => call('POST', '/api/admin/results', { schoolId: 's1', exam: 'Again', full: 100, pass: 35, rows, last: true }), one = { roll: 50, class: '8', dob: '2068-01-05', marks: { A: 40 } };
  await up([one, { ...one, dob: '2068-02-06' , section: 'B' }]); await up([{ ...one, section: 'A', marks: { A: 90 } }]);
  const r = await find({ class: '8', roll: '५०', dob: '2068-01-05' }); assert.deepEqual([r.status, r.body.results.length, r.body.results[0].percentage, r.body.results[0].classTotal], [200, 1, 90, 2]);
  assert.equal((await find({ class: '8', roll: '50', dob: '2068-02-06' })).status, 200);
});
test('a roll that belongs to someone else stops the upload; namesakes in two sections both stay', async () => {
  const up = (rows) => call('POST', '/api/admin/results', { schoolId: 's1', exam: 'Clash', full: 100, pass: 35, rows, last: true }), kid = (o) => ({ name: 'Asha', roll: 1, class: '7', section: '', dob: '2069-01-05', marks: { A: 50 }, ...o });
  assert.equal((await up([kid({}), kid({ roll: 2, dob: '2069-02-06' })])).status, 200);
  const no = await up([kid({ roll: 9, name: 'New', dob: '2069-09-09' }), kid({ name: 'Bina', dob: '2069-03-07' })]); assert.equal(no.status, 409); assert.match(no.body.message, /Section column/);
  assert.equal((await find({ class: '7', roll: '1', dob: '2069-01-05' })).body.results[0].name, 'Asha'); assert.equal((await find({ class: '7', roll: '9', dob: '2069-09-09' })).status, 404, 'nothing from a stopped upload is kept');
  assert.equal((await up([kid({ name: 'Asha Rai' })])).status, 200, 'a corrected name alone is fine');
  assert.equal((await up([kid({ roll: 5, section: 'A' }), kid({ roll: 5, section: 'B' })])).status, 200);
  for (const section of ['A', 'B']) assert.equal((await find({ class: '7', roll: '5', dob: '2069-01-05', section })).body.results.length, 1); assert.equal((await find({ class: '7', roll: '5', dob: '2069-01-05' })).status, 409);
});
test('made-up schools do not count as tries, so they cannot clear the login lock', async () => { for (let i = 0; i < 12; i++) assert.equal((await find({ schoolId: 'nobody', roll: '1' })).status, 404); });
test('an empty request and marks outside the limits are refused', async () => {
  for (const u of ['/api/result', '/api/login', '/api/suggestions']) { const r = await fetch(base + u, { method: 'POST', body: 'null', headers: { 'X-Test': '1' } }); assert.ok(r.status >= 400 && r.status < 500, `${u} ${r.status}`); }
  const up = (A) => call('POST', '/api/admin/results', { schoolId: 's1', exam: 'Limits', full: 50, pass: 20, rows: [{ roll: 1, name: 'L', class: '6', dob: '2069-01-05', marks: { A } }], last: true });
  for (const m of [-1, 50.5, 900]) assert.equal((await up(m)).status, 400, String(m)); for (const m of [0, 50, 'ABS', 'F']) assert.equal((await up(m)).status, 200, String(m));
});
test('the Excel reader names marks it cannot read; blanks, stars and absents are fine', async () => {
  const { readExcel } = await import('./services/excel.ts');
  const r = await readExcel(new File(['Roll,Name,Class,DOB,Maths,Nepali\n1,A,10,2067-04-12,8O,80\n2,B,10,2067-04-13,70,-5\n3,C,10,2067-04-14,*,ABS\n4,D,10,2067-04-15,,A\n5,E,10,2067-04-16,75,45.5\n'], 'a.csv'));
  assert.deepEqual(r.unreadable, ['“8O” (Maths, roll 1)', '“-5” (Nepali, roll 2)']);
});
const excel = async (text) => (await import('./services/excel.ts')).readExcel(text instanceof File ? text : new File([text], 'a.csv'));
test('a student without marks is not published as passed', async () => {
  const r = await excel('Roll,Name,Class,DOB,Maths\n1,A,10,2067-04-12,\n2,B,10,2067-04-13,70\n'); assert.deepEqual([r.noMarks, r.rows.length], [1, 1]);
  await call('POST', '/api/admin/results', { schoolId: 's1', exam: 'Blank', full: 100, pass: 35, rows: [{ roll: 1, name: 'A', class: '5', dob: '2067-04-12', marks: {} }], last: true }); assert.equal((await find({ class: '5', dob: '2067-04-12' })).status, 404);
});
test('the Excel reader tells subjects from other columns', async () => {
  const r = await excel('Roll,Name,Class,DOB,Maths,Mobile Repairing,Average,Attendance Days,Parents Mobile,Contact No\n1,A,कक्षा १०,2067-04-12,80,70,75,190,9800000000,12\n');
  assert.deepEqual([r.subjects, r.highest], [['Maths', 'Mobile Repairing'], 80]); assert.equal(normalizeClass(r.rows[0].class).name, '10');
  assert.equal((await excel('Roll,Name,Class,DOB,Maths\n1,A,9,2067-04-12,A\n2,B,9,2067-04-13,50\n')).asAbsent, 1);
});
test('the Excel reader adds up parts, and reads percent and error cells as shown', async () => {
  const X = await import('xlsx'), file = (rows, change = () => {}) => { const s = X.utils.aoa_to_sheet(rows), b = X.utils.book_new(); change(s); X.utils.book_append_sheet(b, s, 'S'); return new File([X.write(b, { type: 'buffer', bookType: 'xlsx' })], 'a.xlsx'); }, top = ['Roll', 'Name', 'Class', 'DOB'];
  const r = await excel(file([[...top, 'Science', '', '', 'Maths', ''], ['', '', '', '', 'TH', 'PR', 'Total', 'TH', 'PR'], [1, 'A', 9, '2067-04-12', 50, 20, 70, 'ABS', 15], [2, 'B', 9, '2067-04-13', 'ABS', 'ABS', '', 40, 'ABS']]));
  assert.deepEqual(r.rows.map((x) => x.marks), [{ Science: 70, Maths: 'ABS' }, { Science: 'ABS', Maths: 'ABS' }]); assert.deepEqual([r.highest, r.repeated], [70, []]);
  assert.deepEqual((await excel(file([[...top, 'Maths'], [1, 'A', 9, '2067-04-12', 0.8]], (s) => { s.E2.z = '0%'; }))).rows[0].marks, { Maths: 80 });
  assert.deepEqual((await excel(file([[...top, 'Maths'], [1, 'A', 9, '2067-04-12', 80]], (s) => { s.E2 = { t: 'e', v: 42 }; }))).unreadable, ['“#N/A” (Maths, roll 1)']);
});
test('one exam whatever its capitals, and a corrected exam keeps its place', async () => {
  const up = (exam, A) => call('POST', '/api/admin/results', { schoolId: 's1', exam, full: 100, pass: 35, rows: [{ roll: 7, name: 'O', class: '4', dob: '2067-04-12', marks: { A } }], last: true }), wait = () => new Promise((r) => setTimeout(r, 5));
  await up('Term One', 50); await wait(); await up('Term Two', 60); await wait(); await up('term one', 90);
  assert.deepEqual((await find({ class: '4', roll: '7', dob: '2067-04-12' })).body.results.map((r) => [r.examType, r.percentage]), [['Term Two', 60], ['Term One', 90]]);
});
test('marks are kept to 2 decimals, 10.0 is class 10, and an old open form does not hide a class', async () => {
  await call('PUT', '/api/admin/schools/round', { name: 'Round', district: 'Kaski', classes: ['10'], logoUrl: PNG });
  await call('POST', '/api/admin/results', { schoolId: 'round', exam: 'E', full: 100, pass: 35, last: true, rows: [{ roll: 1, name: 'R', class: '10.0', dob: '2067-04-12', marks: { A: 136 / 3 } }, { roll: 1, name: 'S', class: '8', section: 'B', dob: '2067-04-12', marks: { A: 50 } }] });
  assert.deepEqual((await find({ schoolId: 'round', dob: '2067-04-12' })).body.results[0].marks, { A: 45.33 });
  const s = (await call('PUT', '/api/admin/schools/round', { name: 'Round', district: 'Kaski', classes: ['10'], logoUrl: (await call('GET', '/api/schools/round')).body.logoUrl })).body; assert.deepEqual([s.classes, s.sections, s.examTypes], [['8', '10'], { 8: ['B'] }, ['E']]);
  assert.equal((await fetch(base + s.logoUrl)).status, 200); await call('DELETE', '/api/admin/schools/round'); assert.equal((await fetch(base + s.logoUrl)).status, 404, 'pictures go with the school');
});
test('deleting keeps its own backup, and stops when none can be made', async () => {
  const dir = path.join(tmp, 'desk/Backup'), copies = () => fs.readdirSync(dir).filter((f) => f.includes('-before-delete-')), left = async () => (await call('GET', '/api/admin')).body.exams.filter((e) => e.schoolId === 'keep').length;
  await call('PUT', '/api/admin/schools/keep', { name: 'Keep', district: 'Kaski', classes: ['10'] });
  await call('POST', '/api/admin/results', { schoolId: 'keep', exam: 'E', full: 100, pass: 35, last: true, rows: [{ roll: 1, name: 'K', class: '10', dob: '2067-04-12', marks: { A: 50 } }] });
  const old = copies(); fs.renameSync(dir, `${dir}-off`); fs.writeFileSync(dir, '');
  assert.equal((await call('DELETE', '/api/admin/exam?school=keep&exam=E')).status, 500); assert.equal(await left(), 1);
  fs.rmSync(dir); fs.renameSync(`${dir}-off`, dir);
  assert.equal((await call('DELETE', '/api/admin/exam?school=keep&exam=E')).status, 200); assert.equal(await left(), 0);
  const made = copies().filter((f) => !old.includes(f)); assert.equal(made.length, 1);
  const copy = new DatabaseSync(path.join(dir, made[0]), { readOnly: true }); assert.equal(copy.prepare("SELECT COUNT(*) n FROM results WHERE school_id='keep'").get().n, 1); copy.close();
  await call('DELETE', '/api/admin/schools/keep');
});
test('two schools cannot look the same', async () => { assert.equal((await call('PUT', '/api/admin/schools/twin', { name: 'HIMALAYA / School', district: 'Kaski' })).status, 409); assert.equal((await call('PUT', '/api/admin/schools/s1', { name: 'Himalaya / School', district: 'Kaski', classes: ['10'] })).status, 200); });
test('ranks, serial numbers and symbol numbers are not subjects; sheets, dashes and "45/50" are understood', async () => {
  const { readExcel } = await import('./services/excel.ts'), XLSX = await import('xlsx');
  const book = (sheets) => { const b = XLSX.utils.book_new(); for (const [n, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(b, XLSX.utils.aoa_to_sheet(rows), n); return readExcel(new File([XLSX.write(b, { type: 'buffer', bookType: 'xlsx' })], 'a.xlsx')); };
  const extra = ['%', '#', 'Rank in Class', 'Class Rank', 'Sr. No', 'No.', 'Regd. No', 'IEMIS Code', 'Total (500)', 'Symbol No', 'Position'];
  const a = await book({ R: [['Symbol No', 'Roll No', 'Name', 'Class', 'Section', 'DOB', 'English', 'Music', ...extra.filter((x) => x !== 'Symbol No')], [900, 1, 'A', 'IX "B"', '-', '2067-04-12', '45/50', 'good', ...Array(10).fill(3)], [901, '-', 'B', '9', '', '2067-04-12', 40, 'fair', ...Array(10).fill(3)]] });
  assert.deepEqual([a.subjects, a.notMarks, a.outOf, a.skipped, a.rows.map((r) => [r.roll, r.section, r.marks])], [['English'], ['Music'], [50], 1, [['1', '', { English: 45 }]]]);
  assert.deepEqual(normalizeClass('IX "B"'), { name: '9', section: 'B' });
  const two = await book({ '10 A': [['R.No', 'Name of the Student', 'DOB', 'Eng'], [1, 'A', '2067-04-12', 50]], '10 B': [['Roll', 'Name', 'DOB', 'Eng'], [1, 'B', '2067-04-13', 50]] });
  assert.deepEqual([two.rows.map((r) => [r.class, r.section, r.name]), two.repeated], [[['10', 'A', 'A'], ['10', 'B', 'B']], []]);
});
test('replaced pictures go, old listing links open the school, and one IPv6 home is one visitor', async () => {
  const { visitor } = await import('./api.mjs'), save = (o) => call('PUT', '/api/admin/schools/pic', { name: 'Nawalpur Academy', district: 'Nawalpur', classes: ['10'], ...o });
  const a = (await save({ logoUrl: PNG, stampUrl: PNG })).body, b = (await save({ logoUrl: PNG, stampUrl: a.stampUrl })).body, code = async (u) => (await fetch(base + u)).status;
  assert.deepEqual([await code(a.logoUrl), await code(b.logoUrl), await code(b.stampUrl), b.stampUrl], [404, 200, 200, a.stampUrl]);
  assert.equal((await save({ logoUrl: a.logoUrl })).body.logoUrl, undefined, 'a form that still has the old picture does not leave a broken one');
  assert.equal((await call('GET', '/api/schools/listing-480010014', undefined, null)).body.id, 'pic');
  await call('DELETE', '/api/admin/schools/pic'); assert.equal((await call('GET', '/api/schools/listing-480010014', undefined, null)).body.directoryOnly, true);
  assert.deepEqual((await call('GET', '/api/schools?q=a%20b', undefined, null)).body, [], 'a space is not a letter');
  assert.equal(visitor('2001:db8:1:2:aaaa::1'), visitor('2001:db8:1:2:bbbb:1:2:3')); assert.notEqual(visitor('::ffff:10.0.0.1'), visitor('::ffff:10.0.0.2')); assert.equal(visitor(undefined), '');
  assert.equal((await call('POST', '/api/admin/results', { schoolId: 's1', exam: 'Final', full: 100, pass: 35 })).status, 400);
});
test('short rows stay students, sports houses are not sections, and a file can replace an exam', async () => {
  const { readExcel } = await import('./services/excel.ts'), csv = (s) => readExcel(new File([s], 'a.csv'));
  const a = await csv('Roll,Class,DOB,English\n1,Class 10,2067-04-12,50\n2,Class 10,,60\nClass: 9,,,\n3,,2067-04-13,70\n');
  assert.deepEqual([a.rows.map((r) => [r.roll, r.class]), a.noDob], [[['1', 'Class 10'], ['2', 'Class 10'], ['3', '9']], 1]);
  const h = await csv('Roll,Name,Class,House,DOB,English\n1,A,8,Red,2067-04-12,50\n2,B,8,Blue House,2067-04-13,60\n'); assert.deepEqual([h.rows.map((r) => r.section), h.notMarks], [['', ''], ['House']]);
  await call('PUT', '/api/admin/schools/rep', { name: 'Replace', district: 'Kaski' });
  const up = (rolls, o) => call('POST', '/api/admin/results', { schoolId: 'rep', exam: 'E', full: 100, pass: 35, last: true, rows: rolls.map((roll) => ({ roll, name: `S${roll}`, class: '10', dob: '2067-04-12', marks: { A: roll === 9 ? 900 : 50 } })), ...o });
  assert.equal((await up([1, 2])).body.total, 2); assert.equal((await up([3, 9], { replace: true })).status, 400); assert.equal((await up([1])).body.total, 2, 'a refused file keeps the old results');
  assert.equal((await up([3], { replace: true })).body.total, 1); await call('DELETE', '/api/admin/schools/rep');
});
test('the Excel reader names what is written twice', async () => {
  const { readExcel } = await import('./services/excel.ts');
  const r = await readExcel(new File(['Roll,Name,Class,Section,DOB,Science,Science\n5,A,10,A,2067-04-12,60,20\n05,B,X,a,2067-05-05,70,30\n5,C,10,B,2067-06-06,70,30\n'], 'a.csv'));
  assert.deepEqual([r.rows.length, r.repeated, r.clashes], [3, ['subject Science'], ['roll 5 in class 10 A: A and B']]);
  assert.deepEqual((await readExcel(new File(['Roll,Name,Class,DOB,Science\n5,A,10,2067-04-12,60\n05,a,X,2067-05-05,70\n'], 'a.csv'))).repeated, ['roll 5 in class 10']);
});
test('an exam without sections and one with them belong to the same student', async () => {
  const up = (exam, ...rows) => call('POST', '/api/admin/results', { schoolId: 's1', exam, full: 100, pass: 35, last: true, rows: rows.map((r) => ({ roll: 31, class: '3', dob: '2070-04-12', marks: { A: 50 }, ...r })) });
  await up('Mix 1', { name: 'M' }); await up('Mix 2', { name: 'M', section: 'A' });
  for (const section of ['', 'A']) assert.equal((await find({ class: '3', roll: '31', dob: '2070-04-12', section })).body.results.length, 2);
  await up('Mix 2', { name: 'Other' }); // another student with that roll and birthday, in the same exam
  assert.equal((await find({ class: '3', roll: '31', dob: '2070-04-12' })).status, 409); assert.deepEqual((await find({ class: '3', roll: '31', dob: '2070-04-12', section: 'A' })).body.results.map((r) => r.name), ['M', 'M']);
});
test('GPA columns are not subjects, a percent is out of 100, and old Mac dates are right', async () => {
  const r = await excel('Roll,Name,Class,DOB,Maths,Final GPA,Final Grade,Grade Point Average (GPA),English GPA\n1,A,10 Section B,2067-04-12,40%,3.6,3.6,3.6,3.2\n');
  assert.deepEqual([r.subjects, r.outOf, normalizeClass(r.rows[0].class)], [['Maths'], [100], { name: '10', section: 'B' }]);
  const X = await import('xlsx'), book = (old) => { const b = X.utils.book_new(), s = X.utils.aoa_to_sheet([['Roll', 'Name', 'Class', 'DOB', 'Maths'], [1, 'A', 9, 40000, 80], [2, 'B', 9, '2067-04-12', 80]]); s.D2.z = 'yyyy-mm-dd'; X.utils.book_append_sheet(b, s, 'S'); b.Workbook = { WBProps: { date1904: old } }; return new File([X.write(b, { type: 'buffer', bookType: 'xlsx' })], 'a.xlsx'); };
  assert.deepEqual((await excel(book(true))).rows.map((x) => x.dob), ['2013-07-07', '2067-04-12']); assert.equal((await excel(book(false))).rows[0].dob, '2009-07-06');
});
test('admission numbers and fees are not marks, and a date may end in BS or AD', async () => {
  const r = await excel('Roll,Name,Class,DOB,Maths,Admission No,Fee,Ward No.,House\n1,A,10,2067-04-12 BS,80,45,50,3,2\n2,B,10,2067/4/12 (B.S.),80,46,50,3,2\n3,C,10,28/7/2010 A.D.,80,47,50,3,2\n4,D,10,2067-04-12BS,80,47,50,3,2\n');
  assert.deepEqual([r.subjects, r.rows.map((x) => x.dob)], [['Maths'], ['2067-04-12', '2067-04-12', '2010-07-28', '2067-04-12']]);
});
test('sections with names are found wherever the school writes them', async () => {
  const X = await import('xlsx'), D = '2067-04-12', read = async (sheets, merges = []) => { const b = X.utils.book_new(); for (const [n, rows] of Object.entries(sheets)) { const s = X.utils.aoa_to_sheet(rows); s['!merges'] = merges.map((m) => X.utils.decode_range(m)); X.utils.book_append_sheet(b, s, n); } const r = await excel(new File([X.write(b, { type: 'buffer', bookType: 'xlsx' })], 'a.xlsx')); return [r.rows.map((x) => { const c = normalizeClass(x.class); return `${c.name} ${x.section || c.section}`.trim(); }), r.clashes.length]; };
  const two = [['2 SUN', '2 MOON'], 0], top = ['Roll', 'Name', 'Class', 'DOB', 'Maths'], a = [5, 'A', 2, D, 50], b = [5, 'Ramesh', 2, D, 60];
  for (const h of ['Section', 'Section Name', 'House', 'Group', 'Class/Section']) assert.deepEqual(await read({ S: [[...top, h], [...a, 'Sun'], [...b, 'Moon']] }), two, h);
  assert.deepEqual(await read({ S: [['Roll', 'Name', 'Class/Section', 'DOB', 'Maths'], [5, 'A', '2 Sun', D, 50], [5, 'B', '2-Moon', D, 50]] }), two);
  assert.deepEqual(await read({ Sun: [top, a], Moon: [top, b] }), two); assert.deepEqual(await read({ Sheet1: [top, a], Sheet2: [top, b] }), [['2', '2'], 1]);
  assert.deepEqual(await read({ S: [['Class: 2', '', 'Section: Sun'], ['Roll', 'Name', 'DOB', 'Maths'], [5, 'A', D, 50], ['Class 2 Moon'], ['Roll', 'Name', 'DOB', 'Maths'], [5, 'B', D, 50]] }), two);
  assert.deepEqual(await read({ S: [['Class', 'Section', 'Roll', 'Name', 'DOB', 'Maths'], ['Nursery', 'Sun', 1, 'A', D, 50], ['', '', 2, 'B', D, 50], [8, 'Moon', 1, 'C', D, 50], ['', '', 2, 'E', D, 50]].map((r) => r.map((v) => (v === '' ? null : v))) }, ['A2:A3', 'B2:B3', 'A4:A5', 'B4:B5']), [['Nursery SUN', 'Nursery SUN', '8 MOON', '8 MOON'], 0]);
});
test('full marks stop at 100, and the way to show results is kept', async () => {
  assert.equal((await call('POST', '/api/admin/results', { schoolId: 's1', exam: 'Over', full: 101, pass: 35, rows: [] })).status, 400);
  for (const [sent, kept] of [['GPA', 'GPA'], ['CGPA', 'CGPA'], ['x', 'PERCENT'], [undefined, 'PERCENT']]) assert.equal((await call('PUT', '/api/admin/schools/kind', { name: 'Kind', district: 'Kaski', resultType: sent })).body.resultType, kept);
  assert.deepEqual((await call('PUT', '/api/admin/schools/kind', { name: 'Kind', district: 'Kaski', examTypes: ['Mid Term'], examMarks: { 'Mid Term': { full: 50, pass: 18 }, x: { full: 1, pass: 1 } } })).body.examMarks, { 'Mid Term': { full: 50, pass: 18 } });
  await call('DELETE', '/api/admin/schools/kind');
});
test('images cannot reach other files; deleting works', async () => {
  assert.equal((await fetch(`${base}/images/..%2Fresults.sqlite`)).status, 404); assert.equal((await fetch(`${base}/images/results.sqlite`)).status, 404);
  assert.equal((await call('DELETE', '/api/admin/schools/s1')).status, 200); assert.equal((await find({})).status, 404); assert.equal((await call('GET', '/api/admin')).body.schools.length, 1);
  assert.equal(setPassword('another-pass-22'), true); assert.equal((await call('POST', '/api/login', { ...me, pass: 'another-pass-22' }, null)).status, 200);
  resetLogin(); assert.equal((await call('GET', '/api/setup', undefined, null)).body.needed, true);
});
