import React from 'react';
import { useLook } from '../look';
import { Garland, Stamp } from './Art';
import Finder from './Finder';
import Footer from './Footer';
import { A } from './nav';
import Stage from './Stage';

const ROWS = [['Address', 'ABS', 'NG'], ['Page', 'ABS', 'NG'], ['Other pages', '100', 'A+']] as const;

// An address that does not exist: its marksheet says the page was absent, and the search is right there.
const NotFound = () => {
  const { look } = useLook();
  return (
    <div className="page">
      <Stage title="Page not found" className="home">
        <main className="split">
          <div>
            <h1 className="title title-404" lang="ne">यो पाना भेटिएन</h1>
            <p className="lead">No page has this address. Search for the school here, or go back to the <A to="/" className="underline underline-offset-4">first page</A>.</p>
            <Finder />
          </div>
          <div className="example" role="img" aria-label="A marksheet for roll 404, stamped absent">
            <div aria-hidden="true">
              {look === 'hills' && <Garland />}
              <p className="example-name"><span lang="ne">लब्धाङ्क पत्र</span></p>
              <div className="blanks"><p>Name <b className="pen">This page</b></p><p>Roll <b className="pen">404</b></p></div>
              <ul>{ROWS.map(([name, n, g], i) => <li key={name} style={{ '--i': i + 3 } as React.CSSProperties}><span>{name}</span><b className="pen">{n}</b><b className="pen">{g}</b></li>)}</ul>
              <div className="example-foot h-16"><p>Total <b className="pen" style={{ '--i': 6 } as React.CSSProperties}>100</b></p></div>
              <Stamp ne="गयल" en="ABSENT" />
            </div>
          </div>
        </main>
      </Stage>
      <Footer />
    </div>
  );
};
export default NotFound;
