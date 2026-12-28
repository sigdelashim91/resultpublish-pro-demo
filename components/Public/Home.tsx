import React from 'react';
import { useLook } from '../look';
import { Garland, Stamp } from './Art';
import { GroundSteps, GroundSuggest } from './Ground';
import { InkSteps, InkSuggest } from './Certificate';
import { DeskSteps, DeskSuggest } from './Desk';
import Finder from './Finder';
import Footer from './Footer';
import Stage from './Stage';

const MARKS = [['Nepali', 68, 'B'], ['English', 74, 'B+'], ['Mathematics', 81, 'A'], ['Science', 77, 'B+'], ['Social Studies', 83, 'A'], ['Computer', 90, 'A+']] as const;

// Shows a parent what they will get. In the Ink look the values are written in one after another.
const Example = ({ garland }: { garland: boolean }) => (
  <div className="example" role="img" aria-label="Example of a marksheet: 78.83 percent, stamped passed">
    <div aria-hidden="true">
      {garland && <Garland />}
      <p className="example-name"><span lang="ne">लब्धाङ्क पत्र</span> Example</p>
      <div className="blanks"><p>Name <b className="pen">Aarati Gurung</b></p><p>Class <b className="pen">10 A</b></p><p>Roll <b className="pen">14</b></p></div>
      <ul>{MARKS.map(([name, n, g], i) => <li key={name} style={{ '--i': i + 3 } as React.CSSProperties}><span>{name}</span><b className="pen">{n}</b><b className="pen">{g}</b></li>)}</ul>
      <div className="example-foot"><p>Total <b className="pen" style={{ '--i': 9 } as React.CSSProperties}>473</b></p><p>Percent <b className="pen" style={{ '--i': 10 } as React.CSSProperties}>78.83</b></p></div>
      <Stamp />
    </div>
  </div>
);

const Home = () => {
  const { look } = useLook();
  return (
    <div className="page">
      <Stage title="School exam results" className="home">
        <main className="split">
          <div>
            <h1 className="title" lang="ne">नतिजा हेर्नुहोस्</h1>
            <p className="lead">See your exam result and save your marksheet</p>
            <Finder />
          </div>
          <Example garland={look === 'hills'} />
        </main>
      </Stage>
      {look === 'hills' ? <><GroundSteps /><GroundSuggest /></> : look === 'ink' ? <><InkSteps /><InkSuggest /></> : <><DeskSteps /><DeskSuggest /></>}
      <Footer />
    </div>
  );
};
export default Home;
