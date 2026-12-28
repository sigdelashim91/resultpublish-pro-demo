import React, { useEffect, useState } from 'react';
import type { DirectorySchool, School } from '../../types';
import { storageService } from '../../services/storage';
import { schoolMatches } from '../../shared/schoolSearch.js';
import { Logo } from '../Public/Logo';
import { input } from './ui';

export default function DirectoryPicker({ school, saved, isNew, set }: {
  school: School; saved: School[]; isNew: boolean; set: (part: Partial<School>) => void;
}) {
  const [rows, setRows] = useState<DirectorySchool[]>([]);
  const [error, setError] = useState('');
  const [town, setTown] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open && !rows.length) {
      setError('');
      storageService.directory().then(setRows, e => setError(e.message));
    }
  }, [open]);
  const active = rows.find(r => r.directoryId === school.directoryId);
  const options = schoolMatches(rows.filter(r => !town || r.town === town), query) as DirectorySchool[];
  const choose = (entry?: DirectorySchool) => {
    const logo = school.logoUrl?.includes('school-logos/') ? undefined : school.logoUrl;
    set({
      directoryId: entry?.directoryId,
      logoUrl: logo || entry?.logoUrl,
      ...(isNew && entry ? { name: entry.name, address: entry.address, district: entry.district } : {})
    });
    setOpen(false);
  };
  return <div className="mb-5 border border-gray-300 rounded p-3">
    <button type="button" className="font-semibold text-left underline underline-offset-4" aria-expanded={open}
      onClick={() => setOpen(!open)}>{open ? 'Close directory' : 'Find a school in Nawalpur'}</button>
    {school.directoryId && <p className="mt-2 text-sm">Linked to {active?.name || school.directoryId}
      <button type="button" className="ml-3 underline" onClick={() => choose()}>Unlink</button></p>}
    {open && <div className="mt-3 space-y-2">
      <p className="text-sm">{isNew ? 'Selecting a school fills in its name, district and address. Check the details before saving.' : 'Link this school to its directory entry. Your existing details and results stay in place.'}</p>
      <div className="grid sm:grid-cols-2 gap-2">
        <input type="search" className={input} aria-label="Search directory" placeholder="School, place or code" value={query}
          onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} onChange={e => setQuery(e.target.value)} />
        <select className={input} aria-label="Municipality" value={town} onChange={e => setTown(e.target.value)}>
          <option value="">All municipalities</option>
          {[...new Set(rows.map(r => r.town))].sort().map(t => <option key={t}>{t}</option>)}
        </select>
      </div>
      <p role="status" className="text-sm text-gray-600">{error || (!rows.length ? 'Loading schools…' : options.length + ' schools')}</p>
      <ul key={town + query} className="max-h-64 overflow-y-auto divide-y">
        {options.map(r => {
          const owner = saved.find(s => s.directoryId === r.directoryId && s.id !== school.id);
          return <li key={r.directoryId}><button type="button" disabled={!!owner} onClick={() => choose(r)}
            className="flex items-center gap-3 text-left w-full p-2 hover:bg-gray-100 disabled:opacity-60">
            <Logo school={r} className="w-10 h-10 rounded shrink-0 bg-gray-100" />
            <span><strong>{r.name}</strong><span className="block text-sm text-gray-600">{r.address}
              {/^[0-9]+$/.test(r.directoryId) && ' · ' + r.directoryId}
              {owner && ' · Already linked to ' + owner.name}</span></span>
          </button></li>;
        })}
      </ul>
    </div>}
  </div>;
}
