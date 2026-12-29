import React from 'react';
import { useLook } from '../look';
import { GroundFoot } from './Ground';
import { A, SocialLinks } from './nav';

const Footer = () => useLook().look === 'hills' ? <GroundFoot /> : (
  <footer className="foot no-print">
    <div className="foot-links"><ul className="foot-pages"><li><A to="/">Home</A></li><li><A to="/#how">How it works</A></li><li><A to="/#suggest">Send a suggestion</A></li><li><A to="/admin">Admin</A></li></ul><SocialLinks /></div>
    <p>Schools publish these results themselves. If a mark looks wrong, ask the school office.</p>
    <p>© {new Date().getFullYear()} ResultPublish Pro, made by <a href="https://buildkaya.website" target="_blank" rel="noopener">BuildKaya, buildkaya.website</a></p>
  </footer>
);
export default Footer;
