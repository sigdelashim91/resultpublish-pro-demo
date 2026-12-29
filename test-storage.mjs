// npm test: checks services/storage.ts, the code behind the browser demo.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const box = (limit = Infinity) => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k), setItem: (k, v) => { if (v.length > limit) throw new DOMException('full', 'QuotaExceededError'); m.set(k, v); } }; };
const tab = async () => { vite.moduleGraph.invalidateAll(); return (await vite.ssrLoadModule('/services/storage.ts')).storageService; };
const fresh = (limit) => { globalThis.localStorage = box(limit); globalThis.sessionStorage = box(); return tab(); };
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
test('full storage is reported, and the change is not shown as saved', async () => {
  const s = await fresh(50000), school = await s.getSchool(id);
  await assert.rejects(s.saveSchool({ ...school, tagline: 'New', bgImageUrl: 'x'.repeat(60000) }), /was not saved/);
  assert.equal((await s.getSchool(id)).tagline, school.tagline); await s.saveSchool({ ...school, tagline: 'Small' }); assert.equal((await (await tab()).getSchool(id)).tagline, 'Small');
});
test('blocked storage still works until the page is closed', async () => {
  await fresh(); const no = () => { throw new DOMException('denied', 'SecurityError'); }; globalThis.localStorage = { getItem: no, setItem: no };
  const s = await tab(); await up(s, 'First Term', row()); assert.deepEqual(await find(s), ['First Term']);
});
test('contact links are checked and tidied', async () => {
  const s = await fresh(); assert.deepEqual((await s.saveSocial({ whatsapp: '980-0000000', facebook: 'www.facebook.com/x' })).social, { whatsapp: '9779800000000', facebook: 'https://www.facebook.com/x' });
  for (const bad of [{ youtube: 'hello' }, { facebook: 'javascript:alert(1)' }]) await assert.rejects(s.saveSocial(bad), /must be/);
});
test('every history entry has its own id', async () => {
  const s = await fresh(); for (let i = 0; i < 5; i++) await s.saveSchool(await s.getSchool(id));
  const ids = (await s.getAdmin()).logs.map((l) => l.id); assert.equal(new Set(ids).size, 6);
});
