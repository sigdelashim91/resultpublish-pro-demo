import { CLASSES, clean, detectColumns, detectDobOrder, findHeaderRow, normalizeClass, normalizeDob, normalizeSection, parseMark, rollKey } from '../shared/normalize.js';
import type { UploadRow } from './storage';

export interface ParsedExcel { rows: UploadRow[]; subjects: string[]; noDob: number; oddRolls: number; skipped: number; highest: number; repeated: string[]; clashes: string[]; unreadable: string[]; noMarks: number; asAbsent: number; notMarks: string[]; outOf: number[]; }
interface Place { name: string; section: string; }

// Words that name an exam or a file, never a section
const GENERAL = /^(results?|marks?|marksheets?|exams?|terms?|tests?|first|second|third|final|annual|half|unit|monthly|mid|sheet|students?|data|list|boys|girls|class|table)(?![\p{L}])|^\d/iu;
const sectionIn = (name: string) => (GENERAL.test(name) ? '' : normalizeSection(name));

// "Class: 8" and "Section: Moon" written above a table, in one cell or in two
function placeIn(row: any[]): Place | undefined {
  const cells = row.map((v) => clean(v)).filter(Boolean); let place: Place | undefined;
  cells.forEach((cell, i) => {
    const text = /^[\p{L}\p{M}]+[\s.:-]*$/u.test(cell) ? `${cell} ${cells[i + 1] || ''}` : cell;
    if (/^(class|grade|std|standard|कक्षा)(?![\p{L}\p{M}])/iu.test(text)) { const c = normalizeClass(text); if (CLASSES.includes(c.name)) place = { name: c.name, section: c.section.trim() || place?.section || '' }; }
    else if (/^(section|sec)(?![\p{L}])/iu.test(text)) place = { name: place?.name || '', section: normalizeSection(text) };
  });
  return place;
}

// Reads every sheet. Subject names stay exactly as written; blank, "-" and "*" marks are left out.
export async function readExcel(file: File): Promise<ParsedExcel> {
  const XLSX = await import('xlsx');
  const book = /\.csv$/i.test(file.name) ? XLSX.read(await file.text(), { type: 'string', raw: true }) : XLSX.read(await file.arrayBuffer());
  const from1904 = book.Workbook?.WBProps?.date1904 ? 1462 : 0; // files from old Macs count days from 1904, not 1900
  const out: ParsedExcel = { rows: [], subjects: [], noDob: 0, oddRolls: 0, skipped: 0, highest: 0, repeated: [], clashes: [], unreadable: [], noMarks: 0, asAbsent: 0, notMarks: [], outOf: [] };
  const repeated = new Set<string>(), sheetOf: string[] = [];
  const subjects = new Set<string>(), notMarks = new Set<string>(), outOf = new Set<number>();
  let problem = 'No heading row found. The first rows need headings such as Roll, Name, Class and DOB.';
  for (const sheetName of book.SheetNames) {
    const sheet = book.Sheets[sheetName];
    // one cell joined over many students, such as the class or "Absent", counts for each of them
    for (const { s, e } of sheet['!merges'] || []) {
      const top = sheet[XLSX.utils.encode_cell(s)];
      if (!top || (s.c !== e.c && parseMark(top.v) !== 'ABS')) continue;
      for (let r = s.r; r <= e.r; r++) for (let c = s.c; c <= e.c; c++) { const at = XLSX.utils.encode_cell({ r, c }); if (sheet[at]?.v === undefined) sheet[at] = { ...top }; }
    }
    // an error such as #N/A would look blank, and 80% would arrive as 0.8: use what the person sees in the cell
    for (const c of Object.values(sheet) as any[]) if (c?.t === 'e' || (c?.t === 'n' && /%\s*$/.test(c.w || ''))) { c.v = c.w || '#ERROR'; c.t = 's'; }
    const cells = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null, blankrows: false }) as any[][];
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
    for (const c of cols) if (c.reason === 'Not marks') notMarks.add(c.title);
    if (roll < 0 || dob < 0 || !marksIn.length) { problem = `Column missing: ${[roll < 0 && 'Roll', dob < 0 && 'DOB', !marksIn.length && 'subject marks'].filter(Boolean).join(', ')}.`; continue; }
    // where the students below belong when their own row does not say it: a sheet called "10 A" or "Nursery Sun", or the lines above the table
    const named = normalizeClass(sheetName);
    let here: Place = CLASSES.includes(named.name) ? { name: named.name, section: sectionIn(named.section) } : { name: '', section: '' };
    for (const r of cells.slice(0, at)) here = placeIn(r) || here;
    const order = detectDobOrder(body.slice(0, 500).map((r) => r[dob]));
    problem = 'No student in this file has marks.';
    for (const r of body) {
      // a row with a roll number is a student, however short
      if (!/^\d+$/.test(rollKey(r[roll])) && r.filter((v) => clean(v)).length <= 4) { const next = placeIn(r); if (next) { here = next; continue; } } // the next table on the same sheet
      if (clean(r[roll]) && clean(r[roll]) === clean(head[roll])) continue; // its heading
      if (!clean(r[roll]) && !clean(r[name])) continue;
      const c = clean(r[cls]) || here.name;
      if (!rollKey(r[roll]) || !c) { out.skipped++; if (!c) problem = 'No class was found. Add a Class column, or write the class above the table, for example “Class: 8, Section: Moon”.'; continue; }
      const known = normalizeClass(c), own = normalizeSection(r[section]) || (!known.section && (!here.name || here.name === known.name) ? here.section : '');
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
      if (/\D/.test(rollKey(r[roll]))) out.oddRolls++;
      out.rows.push({ name: clean(r[name]), roll: clean(r[roll]), class: c, section: own, dob: born, marks }); sheetOf.push(sheetName);
    }
  }
  if (!out.rows.length && !out.unreadable.length) throw new Error(problem);
  // One sheet for each section, with nothing in the rows to say so: two students then share a roll number, and the sheet names tell them apart.
  const pairs = sameRoll(out.rows).filter((p) => !p.same && !p.section && sheetOf[p.a] !== sheetOf[p.b]), mixed = new Set(pairs.flatMap((p) => [sheetOf[p.a], sheetOf[p.b]]));
  if ([...mixed].every(sectionIn)) out.rows.forEach((r, i) => { if (mixed.has(sheetOf[i]) && !r.section && !normalizeClass(r.class).section) r.section = sectionIn(sheetOf[i]); });
  for (const p of sameRoll(out.rows)) { if (p.same) repeated.add(p.student); else out.clashes.push(`${p.student}: ${out.rows[p.a].name || 'no name'} and ${out.rows[p.b].name || 'no name'}`); }
  out.subjects = [...subjects]; out.repeated = [...repeated]; out.notMarks = [...notMarks]; out.outOf = [...outOf];
  return out;
}

// Rows with one roll number in one class and section. The same name is one student written twice, another name is another student.
function sameRoll(rows: UploadRow[]) {
  const seen = new Map<string, number>(), found: { a: number; b: number; student: string; section: string; same: boolean }[] = [];
  rows.forEach((r, b) => {
    const c = normalizeClass(r.class), section = r.section || c.section, student = `roll ${rollKey(r.roll)} in class ${c.name}${section && ` ${section}`}`, a = seen.get(student);
    if (a !== undefined) found.push({ a, b, student, section, same: rows[a].name.toLowerCase() === r.name.toLowerCase() });
    seen.set(student, b);
  });
  return found;
}
