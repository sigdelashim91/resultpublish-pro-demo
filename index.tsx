import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { reloadOnce } from './services/reload';

window.addEventListener('vite:preloadError', (e) => { if (reloadOnce()) e.preventDefault(); });

// A fault in one page shows a way out instead of an empty screen.
class Safety extends React.Component<{ children: React.ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error: unknown) { console.error(error); }
  render() {
    if (!this.state.broken) return this.props.children;
    return <main className="wait"><div><h1 className="text-2xl font-semibold">This page could not be shown</h1><p className="mt-2 mb-6">Check your connection, then load it again.</p><button className="btn" onClick={() => window.location.reload()}>Load again</button></div></main>;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Safety><App /></Safety>
  </React.StrictMode>
);
