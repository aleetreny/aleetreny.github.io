import { memo, startTransition, useEffect, useState } from 'react';
import { ObjectFrame } from '../objects/kit/ObjectFrame';
import type { RegisteredObject } from '../objects/registry';
import { tx, type Lang } from '../i18n';
import { ObjectTag } from '../uv/Graffiti';
import type { LiveTable, PlacedSplat } from './services';

type State = { visible: boolean; active: boolean; pxPerMm: number };
export class ObjectActivity {
  private state: State = { visible: false, active: false, pxPerMm: 1 };
  private readonly listeners = new Set<() => void>();
  get = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  set(state: State) {
    if (this.state.visible === state.visible && this.state.active === state.active && this.state.pxPerMm === state.pxPerMm) return;
    this.state = state;
    this.listeners.forEach((fn) => fn());
  }
}

type TileProps = {
  object: RegisteredObject;
  i: number;
  lang: Lang;
  table: LiveTable;
  marks: readonly PlacedSplat[];
  reduced: boolean;
};
const Tile = memo(function Tile({ object, i, lang, table, reduced, active, pxPerMm, visible }: TileProps & State) {
  const [seen, setSeen] = useState(visible);
  if (visible && !seen) setSeen(true);
  return (
    <ObjectFrame meta={object.meta} index={i + 1} lang={lang}>
      {(seen || visible) && <object.Component active={active} pxPerMm={pxPerMm} table={table} lang={lang} reducedMotion={reduced} />}
    </ObjectFrame>
  );
});

function DesktopTile(props: TileProps & { activity: ObjectActivity; onPick?: (kind: string) => void }) {
  const { activity, onPick, ...tile } = props;
  const [state, setState] = useState(() => activity.get());
  useEffect(() => {
    const sync = () => startTransition(() => setState(activity.get()));
    sync();
    return activity.subscribe(sync);
  }, [activity]);
  const { i, object: { meta }, lang } = tile;
  // On the open table an object is first brought close, then used: the first
  // press is the shell's, every later one the object's.
  const intercept = (event: React.SyntheticEvent<HTMLDivElement>) => {
    if (!onPick || meta.direct || event.currentTarget.hasAttribute('data-exhibited')
      || event.currentTarget.hasAttribute('data-magnified')) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.type === 'click') onPick(meta.kind);
  };
  // From the keyboard a closed object is one stop: Enter or Space brings it
  // close; its own controls are reachable only once it is (scene.ts keeps
  // them inert until then). A direct object keeps its own focus.
  const closed = Boolean(onPick) && !meta.direct;
  const name = tx(meta.name, lang);
  return (
    <div className="hoja-object" data-table-object={meta.kind} data-object-index={i} data-offscreen="" inert={!state.visible}
      data-direct={meta.direct ? '' : undefined} data-pickable={closed ? '' : undefined}
      tabIndex={closed ? 0 : undefined} role={closed ? 'button' : undefined}
      aria-label={closed ? `${lang === 'es' ? 'Acercar' : 'Bring close'}: ${name}` : undefined}
      onKeyDown={(event) => {
        if (!closed || event.currentTarget.hasAttribute('data-exhibited') || event.target !== event.currentTarget) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        onPick!(meta.kind);
      }}
      onPointerEnter={() => window.dispatchEvent(new CustomEvent('hoja-object-hover', { detail: meta.kind }))}
      onPointerLeave={() => window.dispatchEvent(new CustomEvent('hoja-object-hover', { detail: null }))}
      onPointerDownCapture={intercept} onClickCapture={intercept}>
      <Tile {...tile} {...state} />
      <ObjectTag kind={meta.kind} lang={lang} index={i + 1} size={meta.size} />
    </div>
  );
}

export const ObjectLayer = memo(function ObjectLayer({
  objects, activities, ...props
}: Omit<TileProps, 'i' | 'object'> & {
  objects: readonly RegisteredObject[]; activities: Map<string, ObjectActivity>; onPick?: (kind: string) => void;
}) {
  return (
    <div className="hoja-table-plane" data-table-plane>
      <div className="hoja-table-ink" />
      {objects.map((object, i) => (
        <DesktopTile key={object.meta.kind} object={object} i={i} activity={activities.get(object.meta.kind)!} {...props} />
      ))}
    </div>
  );
});

export function PhoneObject(props: TileProps & State) {
  return <Tile {...props} />;
}
