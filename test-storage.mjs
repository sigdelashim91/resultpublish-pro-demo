// npm test: checks services/storage.ts, the code behind the browser demo.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const box = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k), setItem: (k, v) => m.set(k, v) }; };
// The few parts of IndexedDB that the demo uses. `limit` stands for a full disk. Steps run one after another, as in a browser.
function disk() {
  const kept = new Map(), d = { limit: Infinity }; let queue = Promise.resolve();
  const later = (r, name) => queueMicrotask(() => r[name]?.());
  d.open = () => { const r = { result: { transaction: () => {
    const work = new Map(), tx = {}; let left = 0, ended = false, go; const ready = queue; queue = new Promise((ok) => { go = ok; });
    const end = (how) => { if (!ended) { ended = true; if (how === 'oncomplete') for (const [k, v] of work) kept.set(k, v); go(); later(tx, how); } };
    const ask = (f) => { const q = {}; left++; ready.then(() => { if (ended) return; q.result = f(); q.onsuccess?.(); setImmediate(() => { if (!--left) end([...work.values()].some((v) => JSON.stringify(v).length > d.limit) ? 'onabort' : 'oncomplete'); }); }); return q; };
    tx.abort = () => end('onabort'); tx.objectStore = () => ({ get: (k) => ask(() => structuredClone(kept.get(k))), put: (v, k) => { const c = structuredClone(v); return ask(() => work.set(k, c)); } }); return tx;
  }, createObjectStore() {} } }; later(r, 'onsuccess'); return r; };
  return d;
}
const tab = async () => { vite.moduleGraph.invalidateAll(); return (await vite.ssrLoadModule('/services/storage.ts')).storageService; };
const fresh = () => { globalThis.localStorage = box(); globalThis.sessionStorage = box(); globalThis.indexedDB = disk(); return tab(); };
const id = 'sample-test-school', row = (o) => ({ name: 'Ram', roll: '50', class: '10', section: '', dob: '2067-04-12', marks: { English: 80 }, ...o });
const up = (s, exam, ...rows) => s.saveResults({ schoolId: id, exam, full: 100, pass: 35, rows });
const find = (s, o) => s.findResult({ schoolId: id, class: '10', section: '', roll: '50', dob: '2067-04-12', ...o }).then((r) => r.results.map((x) => x.examType).sort());

test('a student uploaded once without a section and once with one sees both exams', async () => {
  const s = await fresh(); await up(s, 'First Term', row()); await up(s, 'Second Term', row({ section: 'A' }));
  for (const section of ['', 'A']) assert.deepEqual(await find(s, { section }), ['First Term', 'Second Term']);
});
test('two tabs do not undo each other', async () => {
  const a = await fresh(), b = await tab(); await a.getLook(); await b.getLook();
  await up(a, 'First Term', row()); await b.sendSuggestion('hello');
  assert.deepEqual(await find(await tab()), ['First Term']); assert.equal((await a.getAdmin()).suggestions.length, 1);
});
test('a full disk is reported, and the change is not shown as saved', async () => {
  const s = await fresh(), school = await s.getSchool(id); indexedDB.limit = 50000;
  await assert.rejects(s.saveSchool({ ...school, tagline: 'New', bgImageUrl: 'x'.repeat(60000) }), /was not saved/);
  assert.equal((await s.getSchool(id)).tagline, school.tagline); await s.saveSchool({ ...school, tagline: 'Small' }); assert.equal((await (await tab()).getSchool(id)).tagline, 'Small');
});
test('blocked storage still works until the page is closed', async () => {
  await fresh(); const no = () => { throw new DOMException('denied', 'SecurityError'); }; globalThis.localStorage = { getItem: no, setItem: no }; globalThis.indexedDB = { open: no };
  const s = await tab(); await up(s, 'First Term', row()); assert.deepEqual(await find(s), ['First Term']);
});
test('what the older demo kept in localStorage moves over once', async () => {
  const a = await fresh(); const { schools } = await a.getAdmin();
  await fresh(); localStorage.setItem('rp_demo_state_v1', JSON.stringify({ schools: [{ ...schools[0], name: 'Old School' }], results: [], logs: [], suggestions: [], look: 'ink', social: {} }));
  const s = await tab(); assert.equal((await s.getAdmin()).schools[0].name, 'Old School'); assert.equal(localStorage.getItem('rp_demo_state_v1'), null); assert.equal((await (await tab()).getLook()).look, 'ink');
});
test('20,000 students fit, and one of them is found', async () => {
  const s = await fresh(), rows = Array.from({ length: 20000 }, (_, i) => row({ roll: String(i + 1), class: String(1 + i % 12), name: `Student ${i}` }));
  assert.equal(await s.saveResults({ schoolId: id, exam: 'Big', full: 100, pass: 35, rows }), 20000);
  assert.equal((await (await tab()).findResult({ schoolId: id, class: '12', section: '', roll: '12000', dob: '2067-04-12' })).results[0].name, 'Student 11999');
});
test('a roll number of another student stops the upload, unless the old results make way', async () => {
  const s = await fresh(), send = (replace) => s.saveResults({ schoolId: id, exam: 'first term', full: 100, pass: 35, replace, rows: [row({ roll: '2', section: 'A', name: 'Ramesh Rai', dob: '2011-06-03' })] });
  await assert.rejects(send(false), /roll 2 in class 10 A is saved as Sample Student Two, but this file says Ramesh Rai/);
  assert.equal(await send(true), 1); const { exams } = await s.getAdmin(); assert.deepEqual(exams.filter((e) => e.schoolId === id).map((e) => [e.exam, e.students]).sort(), [['First Term', 1], ['Second Term', 6]]);
});
test('full marks stop at 100', async () => { const s = await fresh(); for (const [full, pass] of [[101, 35], [0, 0], [100, 101], [100, -1]]) await assert.rejects(s.saveResults({ schoolId: id, exam: 'X', full, pass, rows: [row()] }), /marks must be between/); });
test('contact links are checked and tidied', async () => {
  const s = await fresh(); assert.deepEqual((await s.saveSocial({ whatsapp: '980-0000000', facebook: 'www.facebook.com/x' })).social, { whatsapp: '9779800000000', facebook: 'https://www.facebook.com/x' });
  for (const bad of [{ youtube: 'hello' }, { facebook: 'javascript:alert(1)' }]) await assert.rejects(s.saveSocial(bad), /must be/);
});
test('every history entry has its own id', async () => {
  const s = await fresh(); for (let i = 0; i < 5; i++) await s.saveSchool(await s.getSchool(id));
  const ids = (await s.getAdmin()).logs.map((l) => l.id); assert.equal(new Set(ids).size, 6);
});
test('percentage, GPA and CGPA', async () => {
  const { gradeSheet, cgpaOf } = await import('./shared/grading.js'), r = (marks, uploadedAt = 1) => ({ marks, fullMarks: 100, passMarks: 35, uploadedAt });
  const letters = (type) => gradeSheet(r({ a: 90, b: 89.99, c: 70, d: 60, e: 50, f: 40, g: 35 }), type).rows.map((x) => x.grade).join(' ');
  assert.equal(letters('GPA'), 'A+ A B+ B C+ C D'); assert.equal(letters('PERCENT'), 'A+ A B+ B C+ C D'); assert.equal(letters('CGPA'), 'A A- B+ B B- F F');
  assert.equal(gradeSheet(r({ a: 90, b: 80 }), 'GPA').gpa, 3.8); assert.equal(gradeSheet(r({ a: 90, b: 34 }), 'GPA').gpa, null); assert.equal(gradeSheet(r({ a: 90, b: 'ABS' }), 'CGPA').gpa, 2);
  const one = r({ a: 90 }, 1), two = r({ a: 60 }, 2); assert.deepEqual([cgpaOf([two, one], one), cgpaOf([two, one], two)], [{ cgpa: 4, semesters: 1 }, { cgpa: 3.5, semesters: 2 }]);
});
