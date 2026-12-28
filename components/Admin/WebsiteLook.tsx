import React, { useState } from 'react';
import { Look } from '../../types';
import { storageService } from '../../services/storage';
import { LOOKS, useLook } from '../look';

// The real first page, made small
const Thumb = ({ id }: { id: Look }) => <div className="thumb" aria-hidden="true"><iframe src={`./?look=${id}`} title={`${id} preview`} tabIndex={-1} loading="lazy" /></div>;

const WebsiteLook = () => {
  const { look, setLook } = useLook(), [busy, setBusy] = useState<Look>(), [error, setError] = useState('');
  const choose = async (id: Look) => { setBusy(id); setError(''); try { setLook((await storageService.saveLook(id)).look); } catch (e) { setError((e as Error).message); } setBusy(undefined); };
  return (
    <div>
      <p className="text-gray-600 mb-6">The look every parent sees. It changes at once and keeps all schools and results.</p>
      {error && <p role="alert" className="mb-4 text-red-800 text-sm">{error}</p>}
      <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-6">{LOOKS.map((l) => (
        <li key={l.id}>
          <div className={`rounded overflow-hidden outline outline-2 outline-offset-4 ${look === l.id ? 'outline-gray-900' : 'outline-transparent'}`}><Thumb id={l.id} /></div>
          <h2 className="text-lg font-medium mt-4">{l.name}</h2><p className="text-gray-600 text-sm mt-1 mb-4">{l.text}</p>
          <div className="flex gap-3"><button disabled={look === l.id || !!busy} onClick={() => choose(l.id)} className="h-11 px-4 rounded font-medium btn-accent disabled:bg-white disabled:text-gray-600">{look === l.id ? 'In use' : busy === l.id ? 'Saving…' : 'Use this look'}</button>
            <a href={`./?look=${l.id}`} target="_blank" rel="noopener" className="h-11 px-4 rounded inline-flex items-center border border-gray-500 hover:bg-gray-200">Preview</a></div>
        </li>))}</ul>
    </div>
  );
};
export default WebsiteLook;
