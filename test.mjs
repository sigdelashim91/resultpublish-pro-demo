// npm test: checks the backend on a throwaway database.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import test from 'node:test';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'results-'));
process.env.DATA_DIR = path.join(tmp, 'data'); process.env.FILES_DIR = path.join(tmp, 'desk');
fs.mkdirSync(path.join(tmp, 'desk/Database/Taken School'), { recursive: true });
const { api, closeDb, resetLogin, setPassword, setupKey } = await import('./api.mjs');
const me = { user: 'office', pass: 'test-only-pass-1', code: '482913' };
const server = http.createServer((q, r) => api(q, r, () => r.end('page'))); await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`; let token;
const call = async (method, url, body, auth = token) => { const r = await fetch(base + url, { method, headers: { ...(auth && { Authorization: `Bearer ${auth}` }) }, body: Buffer.isBuffer(body) ? body : body && JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) }; };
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
  const a = (await find({ section: 'A' })).body.results[0]; assert.deepEqual([a.rank, a.classTotal, a.percentage, a.status], [1, 4, 85, 'PASS']); assert.ok('Mathemetics' in a.marks);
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
test('made-up schools do not count as tries, so they cannot clear the login lock', async () => { for (let i = 0; i < 12; i++) assert.equal((await find({ schoolId: 'nobody', roll: '1' })).status, 404); });
test('the Excel reader names what is written twice', async () => {
  const { readExcel } = await import('./services/excel.ts');
  const r = await readExcel(new File(['Roll,Name,Class,Section,DOB,Science,Science\n5,A,10,A,2067-04-12,60,20\n05,B,X,a,2067-05-05,70,30\n5,C,10,B,2067-06-06,70,30\n'], 'a.csv'));
  assert.deepEqual([r.rows.length, r.repeated], [3, ['subject Science', 'roll 5 in class 10 A']]);
});
test('images cannot reach other files; deleting works', async () => {
  assert.equal((await fetch(`${base}/images/..%2Fresults.sqlite`)).status, 404); assert.equal((await fetch(`${base}/images/results.sqlite`)).status, 404);
  assert.equal((await call('DELETE', '/api/admin/schools/s1')).status, 200); assert.equal((await find({})).status, 404); assert.equal((await call('GET', '/api/admin')).body.schools.length, 1);
  assert.equal(setPassword('another-pass-22'), true); assert.equal((await call('POST', '/api/login', { ...me, pass: 'another-pass-22' }, null)).status, 200);
  resetLogin(); assert.equal((await call('GET', '/api/setup', undefined, null)).body.needed, true);
  server.close(); server.closeAllConnections(); await closeDb(); fs.rmSync(tmp, { recursive: true, force: true });
});
