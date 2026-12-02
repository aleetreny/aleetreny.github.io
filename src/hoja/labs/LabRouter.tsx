import { Suspense } from 'react';
import { LABS } from './registry';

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

export default function LabRouter({ name }: { name?: string }) {
  const found = name ? LABS.find((item) => item.name === name) : undefined;
  if (!found) return <LabIndex />;
  return (
    <Suspense fallback={null}>
      <found.Component />
    </Suspense>
  );
}
