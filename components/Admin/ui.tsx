import React, { useEffect, useRef, useState } from 'react';

export const input = 'w-full h-11 px-3 bg-white border border-gray-500 rounded text-gray-900 text-base outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-900 placeholder:text-gray-500 disabled:opacity-50';
export const label = 'block text-sm font-medium text-gray-800 mb-1.5';

export const Confirm = ({ title, text, yes, onYes, onNo }: { title: string; text: string; yes: string; onYes: () => Promise<void>; onNo: () => void }) => {
  const ref = useRef<HTMLDialogElement>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onNo} aria-label={title} className="w-[calc(100%-2rem)] max-w-sm rounded p-6 bg-white text-gray-900 border border-gray-300 backdrop:bg-black/70">
      <h3 className="text-lg font-semibold mb-2">{title}</h3><p className="text-gray-600 text-sm mb-5">{text}</p>
      {error && <p role="alert" className="text-red-800 text-sm mb-3">{error}</p>}
      <div className="flex gap-3"><button autoFocus onClick={() => ref.current?.close()} className="flex-1 h-11 rounded bg-gray-100 hover:bg-gray-200 font-semibold">Cancel</button><button disabled={busy} onClick={async () => { setBusy(true); try { await onYes(); } catch (e) { setError((e as Error).message); setBusy(false); } }} className="flex-1 h-11 rounded bg-red-700 hover:bg-red-800 text-white font-semibold disabled:opacity-60">{yes}</button></div>
    </dialog>
  );
};

// A box for "A, B, C". It is read when you leave it, so typing a comma or a space is never undone.
export const ListInput = ({ value, onSave, parse, ...rest }: { value: string[]; onSave: (v: string[]) => void; parse: (t: string) => string[] } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value'>) => {
  const joined = value.join(', '), [text, setText] = useState(joined);
  useEffect(() => setText(joined), [joined]);
  return <input {...rest} className={input} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} onBlur={() => { const v = parse(text); setText(v.join(', ')); if (v.join() !== value.join()) onSave(v); }} />;
};
