import React, { useRef } from 'react';
import { useLook } from '../look';
import { Garland, Stamp } from './Art';
import Footer from './Footer';
import { A } from './nav';
import Stage from './Stage';

const Out = ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to} target="_blank" rel="noopener">{children}</a>;
interface Part { ask: string; answer: string; more: React.ReactNode; }
interface Page { title: string; ne: string; lead: string; facts: [string, string][]; parts: Part[]; }

// Both pages say what this website really does. Change them together with the code: when results move to a server, or adverts begin, parts of them are no longer true.
const PRIVACY: Page = {
  title: 'Privacy policy', ne: 'गोपनीयता नीति', lead: 'What this website does with a student’s information',
  facts: [['Results', 'stay in this browser'], ['What you type', 'forgotten when you close'], ['Account', 'not needed'], ['Adverts', 'none'], ['Tracking', 'none']],
  parts: [
    { ask: 'Who can open a result?', answer: 'Anyone who knows the class, roll number and date of birth', more: 'So share these three only with people who may see the result. When two students match, the website also asks for the section before it shows anything.' },
    { ask: 'What is in a result?', answer: 'Name, class, section, roll number, date of birth and marks', more: 'The school puts them here from its Excel file. This website does not collect anything else about a student.' },
    { ask: 'What happens to what I type?', answer: 'It is used once, to find the result', more: 'The class, roll number and date of birth are forgotten when you close or reload the page. You never make an account.' },
    { ask: 'Where is the information kept?', answer: 'In the browser that was used to add it', more: 'This is a demo and has no server of its own. Schools, results, suggestions and settings are not sent to us, and other people cannot see them on their devices. To delete them, clear the data of this website in your browser settings.' },
    { ask: 'Does anyone else receive something?', answer: 'GitHub and Google receive your internet address', more: <>GitHub delivers the pages and Google delivers the letters (fonts), and like every website you open they see the address (IP) of your connection. Read the privacy pages of <Out to="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement">GitHub</Out> and <Out to="https://policies.google.com/privacy">Google</Out>.</> },
    { ask: 'How do I correct or remove a result?', answer: 'Ask the school office', more: 'Only the school can change or delete its results. For a student under 18, a parent or guardian can ask.' },
    { ask: 'Who made this website?', answer: 'Build Kaya, in Kawasoti', more: <>Send questions about this page through <Out to="https://buildkaya.website/contact">buildkaya.website</Out>. See also the <A to="/terms">terms of use</A>.</> },
  ],
};
const TERMS: Page = {
  title: 'Terms of use', ne: 'प्रयोगका सर्तहरू', lead: 'What you may do here, and what a result from here is worth',
  facts: [['Your own result', 'open, save, print'], ['Another student’s', 'only if they agree'], ['This marksheet', 'not the original'], ['A wrong mark', 'ask the school'], ['Price', 'free to look']],
  parts: [
    { ask: 'What may I do here?', answer: 'Look at your own result, or that of your child', more: 'You may save it, print it and share it. Open another student’s result only when that student or their family has agreed.' },
    { ask: 'Is this marksheet official?', answer: 'No, the one signed by the school counts', more: 'Use the marksheet from here to know the result early. For admission, a job or any other official use, take the original from the school. If the two are different, the original is right.' },
    { ask: 'Who is responsible for the marks?', answer: 'The school that published them', more: 'Schools enter the marks themselves. This website adds them up and shows the grade and position, but cannot know whether a mark was written correctly.' },
    { ask: 'What must a school do?', answer: 'Publish only its own students, and keep the marks correct', more: 'A school needs the right to publish these results, corrects a mistake when a family reports it, and keeps its admin login to itself.' },
    { ask: 'What is not allowed?', answer: 'Guessing the details of other students', more: 'Do not try many roll numbers or birth dates, copy results in bulk, change a marksheet and pass it on, or disturb the website for others.' },
    { ask: 'Will the website always work?', answer: 'We try, but we cannot promise it', more: 'This is a demo. It may stop, change or lose what was added to it, so a school keeps its own copy of every Excel file.' },
    { ask: 'Can these terms change?', answer: 'Yes, and the date on this page changes with them', more: <>Send questions through <Out to="https://buildkaya.website/contact">buildkaya.website</Out>. How information is handled is in the <A to="/privacy">privacy policy</A>.</> },
  ],
};

// The short answers first, on a sheet like a marksheet; every question with its full answer below.
const Policy = ({ page }: { page: Page }) => {
  const { look } = useLook(), list = useRef<HTMLDivElement>(null);
  const show = (i: number) => { const h = list.current!.querySelectorAll<HTMLElement>('h2')[i]; h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); };
  return (
    <div className="page">
      <Stage title={page.title} trail={[{ to: '/', text: 'Home' }, { text: page.title }]} className="short plain">
        <div className="split">
          <div><h1 className="title" lang="ne">{page.ne}</h1><p className="lead">{page.title}. {page.lead}.</p></div>
          <div className="example"><div>
            {look === 'hills' && <Garland />}
            <p className="example-name"><span>In short</span></p>
            <dl className="facts">{page.facts.map(([name, value], i) => <div key={name} style={{ '--i': i + 1 } as React.CSSProperties}><dt>{name}</dt><dd className="pen">{value}</dd></div>)}</dl>
            <p className="facts-date">Last changed 29 December 2026</p>
            <Stamp ne="सूचना" en="NOTICE" />
          </div></div>
        </div>
      </Stage>
      <main className="paper"><div className="policy">
        <nav aria-label="Questions on this page"><ul>{page.parts.map((p, i) => <li key={p.ask}><button type="button" onClick={() => show(i)}>{p.ask}</button></li>)}</ul></nav>
        <div ref={list}>{page.parts.map((p) => <section key={p.ask}><h2 tabIndex={-1}>{p.ask}</h2><p className="policy-answer">{p.answer}</p><p>{p.more}</p></section>)}</div>
      </div></main>
      <Footer />
    </div>
  );
};
export const Privacy = () => <Policy key="privacy" page={PRIVACY} />;
export const Terms = () => <Policy key="terms" page={TERMS} />;
