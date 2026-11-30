import { bi, tx, type Lang } from '../i18n';
import type { RegisteredObject } from '../objects/registry';

/** The museum label of the object brought close on /mesa/<kind>: what it is,
 *  how to use it, and the way to the next one. */
export function Exhibit({ objects, kind, lang, go, close }: {
  objects: readonly RegisteredObject[]; kind: string; lang: Lang; go: (kind: string) => void; close: () => void;
}) {
  const index = objects.findIndex(({ meta }) => meta.kind === kind);
  if (index < 0) return null;
  const { meta } = objects[index];
  const { info } = meta;
  const count = objects.length;
  const step = (by: number) => go(objects[(index + by + count) % count].meta.kind);
  const es = lang === 'es';
  return <aside className="hoja-exhibit" aria-label={tx(meta.name, lang)} aria-live="polite">
    <header>
      <code>{String(index + 1).padStart(2, '0')} / {count}</code>
      <button type="button" className="hoja-exhibit-close" onClick={close} aria-label={es ? 'Volver a la mesa' : 'Back to the table'}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
    </header>
    <h2>{tx(meta.name, lang)}</h2>
    <dl>
      <dt>{tx(bi('Qué es', 'What it is'), lang)}</dt>
      <dd>{tx(info.what, lang)}</dd>
      <dt>{tx(bi('Cómo se usa', 'How to use it'), lang)}</dt>
      <dd>{tx(info.how, lang)}</dd>
    </dl>
    <p className="hoja-exhibit-size"><code>{meta.size.w} × {meta.size.h} mm</code>
      <span>{meta.scale === 'real' ? (es ? 'tamaño real' : 'true size') : (es ? 'impreso en tarjeta ISO' : 'printed on an ISO card')}</span></p>
    {count === 2 ? (
      <nav aria-label={es ? 'El otro objeto de esta página' : 'The other object on this page'}>
        <button type="button" className="hoja-control hoja-primary hoja-exhibit-pair" onClick={() => step(1)}>
          <span>{es ? 'Al otro lado' : 'On the other side'} · {tx(objects[(index + 1) % count].meta.name, lang)}</span> ⇄
        </button>
      </nav>
    ) : count > 2 && (
      <nav aria-label={es ? 'Otros objetos' : 'Other objects'}>
        <button type="button" className="hoja-control" onClick={() => step(-1)}>
          ← <span>{tx(objects[(index - 1 + count) % count].meta.name, lang)}</span>
        </button>
        <button type="button" className="hoja-control hoja-primary" onClick={() => step(1)}>
          <span>{tx(objects[(index + 1) % count].meta.name, lang)}</span> →
        </button>
      </nav>
    )}
  </aside>;
}
