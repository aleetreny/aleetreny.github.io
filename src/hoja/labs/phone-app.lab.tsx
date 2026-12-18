import { useState } from 'react';
import PhoneNextApp from '../phoneNext/PhoneNextApp';

export const title = 'Mobile App Preview';

const VIEWPORTS = [
  { id: 'iphone', label: '390 × 844', w: 390, h: 844 },
  { id: 'se', label: '375 × 667', w: 375, h: 667 },
] as const;

export default function PhoneAppLab() {
  const [size, setSize] = useState<(typeof VIEWPORTS)[number]['id']>('iphone');
  const vp = VIEWPORTS.find((v) => v.id === size) ?? VIEWPORTS[0];

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: '#eef1f9',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        padding: 18,
        fontFamily: 'var(--font-text)',
        color: '#172959',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <strong style={{ fontFamily: 'var(--font-display)', fontSize: 20, marginRight: 6 }}>
          Vista previa móvil (App)
        </strong>
        {VIEWPORTS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSize(item.id)}
            style={{
              height: 32,
              padding: '0 12px',
              borderRadius: 999,
              border: '1px solid #cbd3e3',
              background: size === item.id ? '#0c4aea' : '#ffffff',
              color: size === item.id ? '#ffffff' : '#172959',
              fontFamily: 'var(--font-code)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {item.label}
          </button>
        ))}
        <a
          href={`${import.meta.env.BASE_URL}?mobile=app`}
          style={{
            height: 32,
            padding: '0 12px',
            borderRadius: 999,
            border: '1px solid #cbd3e3',
            background: '#ffffff',
            color: '#0c4aea',
            fontSize: 12.5,
            fontWeight: 600,
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          Abrir a pantalla completa ↗
        </a>
      </div>

      <div
        style={{
          width: vp.w,
          height: vp.h,
          maxWidth: '100%',
          maxHeight: 'calc(100dvh - 88px)',
          borderRadius: 34,
          overflow: 'hidden',
          border: '8px solid #172959',
          boxShadow: '0 24px 60px rgba(23, 41, 89, 0.22)',
          background: '#f5f6f4',
          position: 'relative',
        }}
      >
        <PhoneNextApp reduced={false} sandboxed />
      </div>
    </div>
  );
}
