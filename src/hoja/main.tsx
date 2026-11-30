import { StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LABS } from './labs/registry';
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

// The stylesheet's font-display policy can show the first print while the
// browser fetches just the font faces that the current page actually uses.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
