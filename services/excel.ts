import { clean, detectColumns, detectDobOrder, findHeaderRow, normalizeClass, normalizeDob, normalizeSection, parseMark, rollKey } from '../shared/normalize.js';
import type { UploadRow } from './storage';

export interface ParsedExcel { rows: UploadRow[]; subjects: string[]; noDob: number; skipped: number; highest: number; repeated: string[]; unreadable: string[]; noMarks: number; asAbsent: number; notMarks: string[]; outOf: number[]; }

// Reads every sheet. Subject names stay exactly as written; blank, "-" and "*" marks are left out.
export async function readExcel(file: File): Promise<ParsedExcel> {
  const XLSX = await import('xlsx');
  const book = /\.csv$/i.test(file.name) ? XLSX.read(await file.text(), { type: 'string', raw: true }) : XLSX.read(await file.arrayBuffer());
  const from1904 = book.Workbook?.WBProps?.date1904 ? 1462 : 0; // files from old Macs count days from 1904, not 1900
  const out: ParsedExcel = { rows: [], subjects: [], noDob: 0, skipped: 0, highest: 0, repeated: [], unreadable: [], noMarks: 0, asAbsent: 0, notMarks: [], outOf: [] };
  const repeated = new Set<string>(), students = new Set<string>();
  const subjects = new Set<string>(), notMarks = new Set<string>(), outOf = new Set<number>();
  let problem = 'No heading row found. The first rows need headings such as Roll, Name, Class and DOB.';
  for (const sheetName of book.SheetNames) {
    // an error such as #N/A would look blank, and 80% would arrive as 0.8: use what the person sees in the cell
    for (const c of Object.values(book.Sheets[sheetName]) as any[]) if (c?.t === 'e' || (c?.t === 'n' && /%\s*$/.test(c.w || ''))) { c.v = c.w || '#ERROR'; c.t = 's'; }
    const cells = XLSX.utils.sheet_to_json(book.Sheets[sheetName], { header: 1, defval: null, blankrows: false }) as any[][];
    const at = findHeaderRow(cells);
    if (at < 0) continue;
    const width = Math.max(...cells.slice(at, at + 200).map((r) => r.length)), head = Array.from({ length: width }, (_, i) => cells[at][i]), under = cells[at + 1] || [];
    // "Science" over "TH" and "PR": the parts are added up under the subject
    const parts = head.some((h, i) => !clean(h) && clean(under[i])) && under.every((v) => !clean(v) || parseMark(v) === undefined), body = cells.slice(at + (parts ? 2 : 1));
    if (parts) head.forEach((h, i) => { if (clean(under[i])) head[i] = /total|grade|gpa|remark/i.test(clean(under[i])) ? 'Total' : clean(cells[at].slice(0, i + 1).filter((x) => clean(x)).pop()); });
    const cols = detectColumns(head, body.slice(0, 200)) as { index: number; title: string; role: string; reason?: string }[];
    const col = (role: string) => cols.find((c) => c.role === role)?.index ?? -1;
    const roll = col('roll'), name = col('name'), cls = col('class'), section = col('section'), dob = col('dob'), marksIn = cols.filter((c) => c.role === 'subject');
    if (!parts) marksIn.forEach((c, i) => { if (marksIn.findIndex((d) => d.title === c.title) < i) repeated.add(`subject ${c.title}`); });
    const { name: sheetClass, section: sheetPart } = normalizeClass(sheetName), sheetSection = /^[A-Z]$/.test(sheetPart) ? sheetPart : ''; // a sheet called "10 A"
    for (const c of cols) if (c.reason === 'Not marks') notMarks.add(c.title);
    if (roll < 0 || dob < 0 || !marksIn.length) { problem = `Column missing: ${[roll < 0 && 'Roll', dob < 0 && 'DOB', !marksIn.length && 'subject marks'].filter(Boolean).join(', ')}.`; continue; }
    const order = detectDobOrder(body.slice(0, 500).map((r) => r[dob]));
    problem = 'No student in this file has marks.';
    for (const r of body) {
      const fromSheet = cls < 0 && /^(\d+|Nursery|LKG|UKG|KG)$/.test(sheetClass), c = clean(r[cls]) || (fromSheet ? sheetClass : ''), own = normalizeSection(r[section]) || (fromSheet ? sheetSection : '');
      if (!clean(r[roll]) && !clean(r[name])) continue;
      if (!rollKey(r[roll]) || !c) { out.skipped++; continue; }
      const known = normalizeClass(c), part = own || known.section, student = `roll ${rollKey(r[roll])} in class ${known.name}${part && ` ${part}`}`;
      if (students.has(student)) repeated.add(student); students.add(student);
      const marks: Record<string, number | string> = {};
      for (const s of marksIn) {
        const v = r[s.index], m = parseMark(v) as number | string | null | undefined, letter = clean(v).toUpperCase();
        const mark = letter === 'F' ? 'F' : letter === 'A' ? 'ABS' : m;
        if (mark === undefined) out.unreadable.push(`“${clean(v)}” (${s.title}, roll ${clean(r[roll])})`);
        if (mark === null || mark === undefined) continue;
        if (letter === 'A') out.asAbsent++;
        const of = !parts && /\/\s*(\d+)$|%$/.exec(letter); if (of) outOf.add(Number(of[1] || 100)); // a percent is out of 100
        const before = parts ? marks[s.title] : undefined; // absent or F in one part counts for the whole subject
        marks[s.title] = typeof before === 'number' && typeof mark === 'number' ? before + mark : typeof before === 'string' ? before : mark; subjects.add(s.title);
        const sum = marks[s.title]; if (typeof sum === 'number' && sum > out.highest) out.highest = sum;
      }
      if (!Object.keys(marks).length) { out.noMarks++; continue; }
      const day = r[dob], born = normalizeDob(typeof day === 'number' && day < 80000 ? day + from1904 : day, order);
      if (!born) out.noDob++;
      out.rows.push({ name: clean(r[name]), roll: clean(r[roll]), class: c, section: own, dob: born, marks });
    }
  }
  if (!out.rows.length && !out.unreadable.length) throw new Error(problem);
  out.subjects = [...subjects]; out.repeated = [...repeated]; out.notMarks = [...notMarks]; out.outOf = [...outOf];
  return out;
}
