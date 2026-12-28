import fs from 'node:fs';
import { normalizeSchool, schoolMatches } from './schoolSearch.js';

const rows = JSON.parse(fs.readFileSync(new URL('./nawalpur.json', import.meta.url), 'utf8'));
export const directory = rows.map(({ id, name, town, address, source }) => {
  const logoUrl = ['jpg', 'png', 'webp'].map(ext => '/school-logos/' + id + '.' + ext)
    .find(file => fs.existsSync(new URL('../public' + file, import.meta.url)));
  return { directoryId: id, name, town, address, district: 'Nawalpur', source, logoUrl };
});
export const byCode = new Map(directory.map(s => [s.directoryId, s]));

const nameKey = s => normalizeSchool(s.name).replace(/^shree /, '');
const unique = new Map();
for (const row of directory) {
  const key = nameKey(row);
  unique.set(key, unique.has(key) ? null : row);
}

// Only infer a link for an unambiguous name in the same district. Never modify saved data.
export function entryFor(s) {
  if (s.directoryId) return byCode.get(s.directoryId);
  if (/^(nawalparasi|नवलपरासी)$/i.test(s.district.trim())) return;
  if (!/^(nawalpur|east nawalpur|nawalpur east|nawalpur susta east)$/.test(normalizeSchool(s.district))) return;
  return unique.get(nameKey(s));
}

export function searchDirectory(saved, query, brief) {
  const linked = new Set();
  const explicit = new Set(saved.map(s => s.directoryId).filter(Boolean));
  const live = saved.map(s => {
    const entry = entryFor(s);
    if (!entry || (!s.directoryId && explicit.has(entry.directoryId))) return s;
    linked.add(entry.directoryId);
    return { ...s, directoryId: entry.directoryId, alias: entry.name + ' ' + entry.address,
      logoUrl: s.logoUrl || entry.logoUrl };
  });
  const q = normalizeSchool(query);
  const rank = s => {
    const n = normalizeSchool(s.name);
    return n === q || s.directoryId === q ? 2 : n.startsWith(q) ? 1 : 0;
  };
  const sort = (a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name);
  const matches = schoolMatches(live, query).sort(sort).slice(0, 8).map(brief);
  if (matches.length === 8) return matches;
  const extra = schoolMatches(directory, query).filter(s => !linked.has(s.directoryId))
    .sort(sort).slice(0, 8 - matches.length).map(s => ({
      ...brief(s), id: 'listing-' + s.directoryId, directoryOnly: true,
      directoryId: s.directoryId
    }));
  return matches.concat(extra);
}
