import { memo, useState, useSyncExternalStore } from 'react';
import { ObjectFrame } from '../objects/kit/ObjectFrame';
import type { RegisteredObject } from '../objects/registry';
import { tx, type Lang } from '../i18n';
import type { LiveTable, PlacedSplat } from './services';
import { InkMarks } from './InkMarks';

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
const Tile = memo(function Tile({ object, i, lang, table, marks, reduced, active, pxPerMm, visible }: TileProps & State) {
  const [seen, setSeen] = useState(visible);
  if (visible && !seen) setSeen(true);
  return (
    <ObjectFrame meta={object.meta} index={i + 1} lang={lang}>
      {(seen || visible) && <object.Component active={active} pxPerMm={pxPerMm} table={table} lang={lang} reducedMotion={reduced} />}
      <InkMarks marks={marks} kind="object" id={object.meta.kind} />
    </ObjectFrame>
  );
});

function DesktopTile(props: TileProps & { activity: ObjectActivity; onPick?: (kind: string) => void }) {
  const { activity, onPick, ...tile } = props;
  const state = useSyncExternalStore(activity.subscribe, activity.get);
  const { i, object: { meta }, lang } = tile;
  // On the open table an object is first brought close, then used: the first
  // press is the shell's, every later one the object's.
  const intercept = (event: React.SyntheticEvent<HTMLDivElement>) => {
    if (!onPick || event.currentTarget.hasAttribute('data-exhibited')) return;
    if ((event.target as Element).closest('[data-object-grab]')) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.type === 'click') onPick(meta.kind);
  };
  return (
    <div className="hoja-object" data-table-object={meta.kind} data-object-index={i} data-offscreen="" inert={!state.visible}
      onPointerDownCapture={intercept} onClickCapture={intercept}>
      <Tile {...tile} {...state} />
      <span className="hoja-object-name" aria-hidden="true">{tx(meta.name, lang)}</span>
      <button type="button" className="hoja-object-grab" data-object-grab={meta.kind}
        aria-label={`${lang === 'es' ? 'Mover' : 'Move'} ${tx(meta.name, lang)}`}
        title={lang === 'es' ? 'Arrastrar o usar las flechas' : 'Drag or use arrow keys'}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M8 1v14M1 8h14M6 3l2-2 2 2M6 13l2 2 2-2M3 6 1 8l2 2m10-4 2 2-2 2" stroke="currentColor" />
        </svg>
      </button>
    </div>
  );
}

export function ObjectLayer({
  objects, activities, ...props
}: Omit<TileProps, 'i' | 'object'> & {
  objects: readonly RegisteredObject[]; activities: Map<string, ObjectActivity>; onPick?: (kind: string) => void;
}) {
  return (
    <div className="hoja-table-plane" data-table-plane>
      <div className="hoja-table-ink"><InkMarks marks={props.marks} kind="table" /></div>
      {objects.map((object, i) => (
        <DesktopTile key={object.meta.kind} object={object} i={i} activity={activities.get(object.meta.kind)!} {...props} />
      ))}
    </div>
  );
}

export function PhoneObject(props: TileProps & State) {
  return <Tile {...props} />;
}
