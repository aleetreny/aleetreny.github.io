// Specimen of the contract in tokens.ts: inks, overprint, type scale, a face
// with its grid. If something here looks wrong, every face will too.

import { FACE_GRID, FONT, INK, MM, OVERPRINT, PAPER, SHEET, TINT, TYPE_PT, pt } from '../tokens';

export const title = 'Inks, type scale and the face grid';

const swatch = (name: string, hex: string) => (
  <div key={name} style={{ display: 'grid', gap: 4 }}>
    <div style={{ width: 120, height: 72, background: hex, outline: '1px solid #dce0e8' }} />
    <code style={{ fontFamily: FONT.code, fontSize: 11 }}>{name} {hex}</code>
  </div>
);

export default function TokensLab() {
  const { margin, columns, gutter, baseline } = FACE_GRID;
  const inner = SHEET.faceW - margin.left - margin.right;
  const col = (inner - gutter * (columns - 1)) / columns;
  const scale = 0.62;
  return (
    <main style={{ padding: 32, display: 'grid', gap: 40 }}>
      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        {Object.entries(INK).map(([k, v]) => swatch(k, v))}
        {Object.entries(OVERPRINT).map(([k, v]) => swatch(k, v))}
        {Object.entries(TINT).map(([k, v]) => swatch(k, v))}
      </section>
      <section style={{ display: 'grid', gap: 6 }}>
        {TYPE_PT.map((size) => (
          <div key={size} style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
            <code style={{ fontFamily: FONT.code, fontSize: 11, width: 60 }}>{size} pt</code>
            <span style={{ fontFamily: size >= 14 ? FONT.display : FONT.text, fontWeight: size >= 14 ? 600 : 400, fontSize: pt(size) * MM * scale }}>
              Alejandro Treny Ortega — 1 m²
            </span>
          </div>
        ))}
      </section>
      <section>
        <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
          <div style={{ position: 'relative', width: SHEET.faceW * MM, height: SHEET.faceH * MM, background: PAPER, boxShadow: '0 1px 0 #dce0e8' }}>
            {Array.from({ length: columns }, (_, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute', top: margin.top * MM, bottom: margin.bottom * MM,
                  left: (margin.left + i * (col + gutter)) * MM, width: col * MM, background: 'rgba(12,74,234,.06)',
                }}
              />
            ))}
            <div
              style={{
                position: 'absolute', inset: `${margin.top * MM}px ${margin.right * MM}px ${margin.bottom * MM}px ${margin.left * MM}px`,
                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${baseline * MM - 1}px, rgba(218,239,55,.9) ${baseline * MM - 1}px, rgba(218,239,55,.9) ${baseline * MM}px)`,
              }}
            />
            <code style={{ position: 'absolute', left: margin.left * MM, bottom: 4 * MM, fontFamily: FONT.code, fontSize: pt(6) * MM, color: INK.navy }}>
              {SHEET.faceW} × {SHEET.faceH} mm · {columns} col × {col.toFixed(2)} mm · gutter {gutter} · baseline {baseline}
            </code>
          </div>
        </div>
      </section>
    </main>
  );
}
