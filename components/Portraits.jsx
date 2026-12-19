'use client';

import { useEffect, useState } from 'react';
import Wordmark from './Wordmark';

const portraits = [
  { name: 'Creative director', src: '/assets/vl-director.jpg', focus: '21%' },
  { name: 'Fashion designer', src: '/assets/vl-designer.jpg', focus: '32%' },
  { name: 'Photographer', src: '/assets/vl-photographer.jpg', focus: '29%' },
];

export default function Portraits({ web, intro, skip }) {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    function syncMotion() {
      setPaused(preference.matches);
    }
    syncMotion();
    preference.addEventListener('change', syncMotion);
    return () => preference.removeEventListener('change', syncMotion);
  }, []);

  useEffect(() => {
    if (intro || paused) return;
    const timer = window.setInterval(() => {
      setCurrent(index => (index + 1) % portraits.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [intro, paused]);

  return (
    <section className={intro ? 'vl-wall vl-intro' : 'vl-wall'} aria-label={intro ? "Visitinglink" : "Visitinglink profession portraits"}>
      {intro ? <img src="/assets/vl-office.jpg" alt="" className="vl-cover" data-current="true" fetchPriority="high" /> : portraits.map(({ name, src, focus }, index) => (
        <img key={name} src={src} alt="" className="vl-cover" data-current={current === index}
          fetchPriority={index === 0 ? 'high' : 'auto'} style={{ objectPosition: '50% ' + focus }} />
      ))}
      <div className="vl-wall-brand">
        <Wordmark web={web} />
        {intro && <div className="vl-intro-line" aria-hidden="true" />}
      </div>
      {intro ? <button className="vl-skip" type="button" onClick={skip}>Skip intro</button> :
        <div className="vl-slide-controls">
          {portraits.map(({ name }, index) => (
            <button type="button" key={name} aria-label={name} aria-pressed={current === index}
              onClick={() => { setCurrent(index); setPaused(true); }}><span /></button>
          ))}
          <button type="button" aria-label={paused ? 'Play slideshow' : 'Pause slideshow'} onClick={() => setPaused(value => !value)}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              {paused ? <path d="M4 2 14 8 4 14Z" /> : <path d="M3 2h3v12H3zm7 0h3v12h-3z" />}
            </svg>
          </button>
        </div>}
    </section>
  );
}
