import React, { useState } from 'react';
import { storageService } from '../../services/storage';

export const STEPS = [['Find your school', 'Type its name, or the town it is in.'], ['Enter your details', 'Class, roll number and date of birth. BS and AD dates both work.'], ['Save the marksheet', 'Download it as a PDF, or print it.']];

export const SuggestForm = ({ onSent }: { onSent?: (sent: boolean) => void }) => {
  const [message, setMessage] = useState(''), [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const done = (v: boolean) => { setSent(v); onSent?.(v); };
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setError(''); setBusy(true); try { await storageService.sendSuggestion(message); done(true); setMessage(''); } catch (err) { setError((err as Error).message); } setBusy(false); };
  return sent ? <div className="sent" role="status"><p>Suggestion sent. Thank you.</p><button className="btn btn-quiet" onClick={() => done(false)}>Write another</button></div> : (
    <form onSubmit={submit}>
      <label htmlFor="idea" className="field-label">Your suggestion</label>
      <textarea id="idea" required maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} className="field field-tall" />
      {error && <p role="alert" className="problem mt-3">{error}</p>}
      <button disabled={busy} className="btn btn-big mt-4">{busy ? 'Sending…' : 'Send suggestion'}</button>
    </form>);
};
