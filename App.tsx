import React, { lazy, Suspense } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { LookProvider } from './components/look';
import { ScrollKeeper } from './components/Public/nav';
import Home from './components/Public/Home';
import CheckResult from './components/Public/CheckResult';
import NotFound from './components/Public/NotFound';
import { Privacy, Terms } from './components/Public/Policy';

const AdminPanel = lazy(() => import('./components/Admin/AdminPanel'));

const App = () => (
  <LookProvider><HashRouter>
    <ScrollKeeper />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/school/:schoolId" element={<CheckResult />} />
      <Route path="/admin" element={<Suspense fallback={null}><AdminPanel /></Suspense>} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  </HashRouter></LookProvider>
);

export default App;
