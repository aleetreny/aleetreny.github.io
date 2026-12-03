import { memo, startTransition, useEffect, useState, type ComponentType } from 'react';
import { ObjectFrame } from '../objects/kit/ObjectFrame';
import type { RegisteredObject } from '../objects/registry';
import type { ObjectProps } from '../objects/types';
import { tx, type Lang } from '../i18n';
import { LazyObjectTag as ObjectTag } from '../shell/uvLazy';
import type { LiveTable, PlacedSplat } from './services';

type State = { visible: boolean; active: boolean; pxPerMm: number; warm?: boolean };
export class ObjectActivity {
  private state: State = { visible: false, active: false, pxPerMm: 1, warm: false };
  private readonly listeners = new Set<() => void>();
  get = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  set(state: State) {
    const warm = Boolean(state.warm || state.visible || this.state.warm);
    if (this.state.visible === state.visible && this.state.active === state.active
      && this.state.pxPerMm === state.pxPerMm && Boolean(this.state.warm) === warm) return;
    this.state = { ...state, warm };
    this.listeners.forEach((fn) => fn());
  }
}

// A slot's scene visibility is independent of its chunk. Pace the React
// mounts after the imports resolve, so one slow chunk cannot hold all the
// visible objects in the same suspended transition.
class ArtworkMounts {
  private frame = 0;
  private readonly pending = new Set<() => void>();
  private busy?: () => boolean;

  setBusy(fn?: () => boolean) {
    this.busy = fn;
  }

  enqueue = (mount: () => void) => {
    this.pending.add(mount);
    if (!this.frame) this.frame = requestAnimationFrame(this.paint);
    return () => {
      this.pending.delete(mount);
      if (this.pending.size) return;
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    };
  };

  private paint = () => {
    this.frame = 0;
    if (this.busy?.()) {
      if (this.pending.size) this.frame = requestAnimationFrame(this.paint);
      return;
    }
    const deadline = performance.now() + 2.5;
    let count = 0;
    for (const mount of this.pending) {
      this.pending.delete(mount);
      startTransition(mount);
      if (++count >= 2 || performance.now() >= deadline) break;
    }
    if (this.pending.size) this.frame = requestAnimationFrame(this.paint);
  };
}

type TileProps = {
  object: RegisteredObject;
  i: number;
  lang: Lang;
  table: LiveTable;
  marks: readonly PlacedSplat[];
  reduced: boolean;
};
const Tile = memo(function Tile({ object, i, lang, table, reduced, active, pxPerMm, visible, warm, artwork: Artwork = object.Component }:
  TileProps & State & { artwork?: ComponentType<ObjectProps> | null }) {
  const [seen, setSeen] = useState(visible || Boolean(warm));
  if ((visible || warm) && !seen) setSeen(true);
  return (
    <ObjectFrame meta={object.meta} index={i + 1} lang={lang} pending={visible && Artwork === null}>
      {Artwork && (seen || visible || warm) && <Artwork active={active} pxPerMm={pxPerMm} table={table} lang={lang} reducedMotion={reduced} />}
    </ObjectFrame>
  );
});

function DesktopTile(props: TileProps & { activity: ObjectActivity; mounts: ArtworkMounts; onPick?: (kind: string) => void }) {
  const { activity, mounts, onPick, ...tile } = props;
  const { object } = tile;
  const [artwork, setArtwork] = useState<ComponentType<ObjectProps> | null>(() => object.load ? null : object.Component);
  const [state, setState] = useState(() => activity.get());
  useEffect(() => {
    const sync = () => startTransition(() => setState(activity.get()));
    sync();
    return activity.subscribe(sync);
  }, [activity]);
  const shouldLoad = state.visible || Boolean(state.warm);
  useEffect(() => {
    if (!shouldLoad || artwork || !object.load) return;
    let cancelled = false;
    let unqueue: (() => void) | undefined;
    const queue = (Component: ComponentType<ObjectProps>) => {
      if (!cancelled) unqueue = mounts.enqueue(() => setArtwork(() => Component));
    };
    void object.load().then(({ default: Component }) => queue(Component), () => queue(object.Component));
    return () => {
      cancelled = true;
      unqueue?.();
    };
  }, [artwork, mounts, object, shouldLoad]);
  const { i, object: { meta }, lang } = tile;
  // On the open table an object is first brought close, then used: the first
  // press is the shell's, every later one the object's.
  const intercept = (event: React.SyntheticEvent<HTMLDivElement>) => {
    if (!onPick || meta.direct || event.currentTarget.hasAttribute('data-exhibited')) return;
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
      <Tile {...tile} {...state} artwork={artwork} />
      <ObjectTag kind={meta.kind} lang={lang} index={i + 1} size={meta.size} />
    </div>
  );
}

export const ObjectLayer = memo(function ObjectLayer({
  objects, activities, tablePick = false, busy, ...props
}: Omit<TileProps, 'i' | 'object'> & {
  objects: readonly RegisteredObject[]; activities: Map<string, ObjectActivity>; onPick?: (kind: string) => void;
  tablePick?: boolean; busy?: () => boolean;
}) {
  const [mounts] = useState(() => new ArtworkMounts());
  useEffect(() => { mounts.setBusy(busy); }, [mounts, busy]);
  return (
    <div className="hoja-table-plane" data-table-plane>
      <div className="hoja-table-ink" />
      <div className="hoja-table-instruments" data-table-pick={tablePick ? '' : undefined}>
        {objects.map((object, i) => (
          <DesktopTile key={object.meta.kind} object={object} i={i} activity={activities.get(object.meta.kind)!} mounts={mounts} {...props} />
        ))}
      </div>
    </div>
  );
});

export function PhoneObject(props: TileProps & State) {
  return <Tile {...props} />;
}
