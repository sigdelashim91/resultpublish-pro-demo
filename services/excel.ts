import { clean, detectColumns, detectDobOrder, findHeaderRow, normalizeClass, normalizeDob, normalizeSection, parseMark, rollKey } from '../shared/normalize.js';
import type { UploadRow } from './storage';

export interface ParsedExcel { rows: UploadRow[]; subjects: string[]; noDob: number; skipped: number; highest: number; repeated: string[]; }

// Reads every sheet. Subject names stay exactly as written; blank, "-" and "*" marks are left out.
export async function readExcel(file: File): Promise<ParsedExcel> {
  const XLSX = await import('xlsx');
  const book = /\.csv$/i.test(file.name) ? XLSX.read(await file.text(), { type: 'string', raw: true }) : XLSX.read(await file.arrayBuffer());
  const out: ParsedExcel = { rows: [], subjects: [], noDob: 0, skipped: 0, highest: 0, repeated: [] };
  const repeated = new Set<string>(), students = new Set<string>();
  const subjects = new Set<string>();
  let problem = 'No heading row found. The first rows need headings such as Roll, Name, Class and DOB.';
  for (const sheetName of book.SheetNames) {
    const cells = XLSX.utils.sheet_to_json(book.Sheets[sheetName], { header: 1, defval: null, blankrows: false }) as any[][];
    const at = findHeaderRow(cells);
    if (at < 0) continue;
    const width = Math.max(...cells.slice(at, at + 200).map((r) => r.length)), body = cells.slice(at + 1);
    const cols = detectColumns(Array.from({ length: width }, (_, i) => cells[at][i]), body.slice(0, 200)) as { index: number; title: string; role: string }[];
    const col = (role: string) => cols.find((c) => c.role === role)?.index ?? -1;
    const roll = col('roll'), name = col('name'), cls = col('class'), section = col('section'), dob = col('dob'), marksIn = cols.filter((c) => c.role === 'subject');
    marksIn.forEach((c, i) => { if (marksIn.findIndex((d) => d.title === c.title) < i) repeated.add(`subject ${c.title}`); });
    const sheetClass = normalizeClass(sheetName).name;
    if (roll < 0 || dob < 0 || !marksIn.length) { problem = `Column missing: ${[roll < 0 && 'Roll', dob < 0 && 'DOB', !marksIn.length && 'subject marks'].filter(Boolean).join(', ')}.`; continue; }
    const order = detectDobOrder(body.slice(0, 500).map((r) => r[dob]));
    for (const r of body) {
      const c = clean(r[cls]) || (cls < 0 && /^(\d+|Nursery|LKG|UKG|KG)$/.test(sheetClass) ? sheetClass : '');
      if (!clean(r[roll]) && !clean(r[name])) continue;
      if (!clean(r[roll]) || !c) { out.skipped++; continue; }
      const known = normalizeClass(c), part = normalizeSection(r[section]) || known.section, student = `roll ${rollKey(r[roll])} in class ${known.name}${part && ` ${part}`}`;
      if (students.has(student)) repeated.add(student); students.add(student);
      const marks: Record<string, number | string> = {};
      for (const s of marksIn) {
        const v = r[s.index], m = parseMark(v) as number | string | null | undefined, letter = clean(v).toUpperCase();
        const mark = letter === 'F' ? 'F' : letter === 'A' ? 'ABS' : m;
        if (mark === null || mark === undefined) continue;
        marks[s.title] = mark; subjects.add(s.title);
        if (typeof mark === 'number' && mark > out.highest) out.highest = mark;
      }
      const born = normalizeDob(r[dob], order);
      if (!born) out.noDob++;
      out.rows.push({ name: clean(r[name]), roll: clean(r[roll]), class: c, section: normalizeSection(r[section]), dob: born, marks });
    }
  }
  if (!out.rows.length) throw new Error(problem);
  out.subjects = [...subjects]; out.repeated = [...repeated];
  return out;
}
