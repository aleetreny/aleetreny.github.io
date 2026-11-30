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
    if (!onPick || meta.direct || event.currentTarget.hasAttribute('data-exhibited')) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.type === 'click') onPick(meta.kind);
  };
  return (
    <div className="hoja-object" data-table-object={meta.kind} data-object-index={i} data-offscreen="" inert={!state.visible}
      data-direct={meta.direct ? '' : undefined}
      onPointerDownCapture={intercept} onClickCapture={intercept}>
      <Tile {...tile} {...state} />
      <span className="hoja-object-name" aria-hidden="true">{tx(meta.name, lang)}</span>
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
