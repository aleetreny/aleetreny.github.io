import { StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LABS } from './labs/registry';
import { preparePosterPlate } from './poster/plate';
import App from './shell/App';
import './styles/base.css';

function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

function LabIndex() {
  return (
    <main style={{ padding: 32, fontFamily: 'var(--font-text)' }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 44, margin: '0 0 16px' }}>Labs</h1>
      <ul style={{ fontFamily: 'var(--font-code)', fontSize: 14 }}>
        {LABS.map((lab) => (
          <li key={lab.name}>
            <a href={`#/lab/${lab.name}`} style={{ color: 'var(--ink-blue)' }}>{lab.name}</a>
          </li>
        ))}
      </ul>
    </main>
  );
}

/** `#/lab` and `#/lab/<name>` are the workbenches; everything else is the
 *  site, whose own routes the shell reads. */
function Root() {
  const hash = useHash();
  const lab = /^#\/lab(?:\/([\w-]+))?/.exec(hash);
  if (lab) {
    const found = lab[1] ? LABS.find((item) => item.name === lab[1]) : undefined;
    if (!found) return <LabIndex />;
    return (
      <Suspense fallback={null}>
        <found.Component />
      </Suspense>
    );
  }
  return <App />;
}

async function start() {
  const fonts = [
    ...[500, 600, 700].map((weight) => `${weight} 16px "Barlow Condensed"`),
    ...[400, 500, 600, 700].map((weight) => `${weight} 16px Barlow`),
    'italic 400 16px Barlow', 'italic 500 16px "Barlow Condensed"',
    '400 16px "JetBrains Mono"', '500 16px "JetBrains Mono"',
  ];
  await Promise.allSettled([
    preparePosterPlate(),
    ...fonts.map((font) => document.fonts.load(font, 'Una hoja · ÁÉÜñ')),
  ]);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
}

void start();
