import React from 'react';
import { useLook } from '../look';
import { Flags, Hills, Tools } from './Art';
import { Ruler } from './Desk';
import { A, TopBar, useOnScreen } from './nav';

// The first screen of every public page: the header, the drawing of the chosen look and the content.
const Stage = ({ children, trail, title, className = '' }: { children: React.ReactNode; title: string; trail?: { to?: string; onClick?: () => void; text: string }[]; className?: string }) => {
  const { look } = useLook(), art = useOnScreen<HTMLDivElement>();
  React.useEffect(() => { document.title = `${title} | ResultPublish Pro`; }, [title]);
  return (
    <>
      {look === 'blue' && <Ruler />}
      <TopBar />
      <div id="main" tabIndex={-1} ref={art} className={`stage no-print ${className}`}>
        {look === 'hills' ? <><Hills /><Flags /></> : look === 'blue' ? <Tools /> : null}
        {trail && <nav aria-label="Breadcrumb" className="trail"><ol>{trail.map((t) => <li key={t.text}>{t.to ? <A to={t.to}>{t.text}</A> : t.onClick ? <button onClick={t.onClick}>{t.text}</button> : <span aria-current="page">{t.text}</span>}</li>)}</ol></nav>}
        {children}
      </div>
    </>
  );
};
export default Stage;
