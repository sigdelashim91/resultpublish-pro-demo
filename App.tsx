import React, { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LookProvider } from './components/look';
import { ScrollKeeper } from './components/Public/nav';
import Home from './components/Public/Home';
import CheckResult from './components/Public/CheckResult';

const AdminPanel = lazy(() =>
  import('./components/Admin/AdminPanel').catch((err) => {
    if (!sessionStorage.getItem('rp_reloaded')) {
      sessionStorage.setItem('rp_reloaded', '1');
      window.location.reload();
    }
    throw err;
  }),
);

const App = () => (
  <LookProvider><HashRouter>
    <ScrollKeeper />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/school/:schoolId" element={<CheckResult />} />
      <Route path="/admin" element={<Suspense fallback={null}><AdminPanel /></Suspense>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </HashRouter></LookProvider>
);

export default App;
