import { foldPlan, HINGES, PANELS } from '../engine/folding';
import { type Lang } from '../i18n';
import { cellOf, RECTO_FACES, type FaceId, type Side } from '../sheet/ids';
import { faceLabel, titleOf } from './routes';

const creases = foldPlan(0, 'recto').steps.flatMap(({ joints }) => HINGES.flatMap((hinge) => {
  const joint = joints.get(hinge.id);
  if (!joint) return [];
  const { col, row } = PANELS[hinge.a];
  return [{
    key: hinge.id,
    x1: col + Number(hinge.axis === 'y'), y1: row + Number(hinge.axis === 'x'),
    x2: col + 1, y2: row + 1,
    mountain: hinge.axis === 'y' ? joint.sign > 0 : joint.sign < 0,
  }];
}));

export function Locator({
  lang, current, side, visited, go,
}: {
  lang: Lang;
  current?: FaceId;
  side: Side;
  visited: ReadonlySet<FaceId>;
  go: (id: FaceId) => void;
}) {
  const es = lang === 'es';
  if (side === 'verso') return null;
  return (
    <nav className="hoja-locator" aria-label={es ? 'Índice de la hoja' : 'Sheet index'}>
      <div className="hoja-diagram">
        {RECTO_FACES.map((id) => (
          <button key={id} type="button" aria-current={current === id ? 'location' : undefined}
            aria-label={faceLabel(id, lang)}
            title={titleOf(id, lang)} data-visited={visited.has(id) ? '' : undefined}
            onClick={() => go(id)}>
            {id}
          </button>
        ))}
        <svg aria-hidden="true" className="hoja-crease-pattern" viewBox="0 0 4 4" preserveAspectRatio="none">
          {creases.map(({ key, x1, x2, y1, y2, mountain }) => (
            <line key={key}
              x1={side === 'recto' ? x1 : 4 - x1}
              x2={side === 'recto' ? x2 : 4 - x2}
              y1={y1} y2={y2}
              strokeDasharray={mountain === (side === 'recto') ? '5 2 1 2' : '2 3'} vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>
      <div className="hoja-fold-key" aria-hidden="true">
        <span><i className="mountain" />{es ? 'Montaña' : 'Mountain'}</span>
        <span><i />{es ? 'Valle' : 'Valley'}</span>
      </div>
    </nav>
  );
}

export function relevantSide(face: FaceId | undefined, fallback: Side): Side {
  return face ? cellOf(face).side : fallback;
}
