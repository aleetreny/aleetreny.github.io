import type { Projection } from '../engine/camera';
import { add, dot, scale, sub, type Vec3 } from '../engine/geometry';
import type { ProjectedFace } from '../engine/projection';
import type { SheetFrame } from '../engine/sheet';
import { clamp } from '../engine/spring';
import { PopUp } from '../physics';
import { drawPopUp } from '../physics/PopUp';
import { Lab, Mobility, Studies } from '../pictograms';
import { LIGHT, MM } from '../tokens';

const TABS = [
  { id: '0:1', offset: 44, Mark: Studies },
  { id: '5:6', offset: 85, Mark: Lab },
  { id: '10:14', offset: 55, Mark: Mobility },
] as const;
// Unequal returns collapse flat into the closed stack and lift out of the
// underfold as the panels separate.
const SPEC = { lengthMm: 32, glueAngles: [2 * Math.PI / 3, 3 * Math.PI / 4] as const };
const unit = (v: Vec3) => scale(v, 1 / Math.hypot(v.x, v.y, v.z));

export function PopUpLayer() {
  return TABS.map(({ id, Mark }) => (
    <div key={id} className="hoja-pop-up" data-pop-up={id} hidden>
      <PopUp phi={0} spec={SPEC}>
        <div className="hoja-pop-up-ink"><Mark size={17} /></div>
      </PopUp>
    </div>
  ));
}

export function placePopUps(
  nodes: ReadonlyMap<string, HTMLElement>, frame: SheetFrame, camera: Projection,
  visible: readonly ProjectedFace[], reduced: boolean,
) {
  for (const { id, offset } of TABS) {
    const node = nodes.get(id)!;
    const bond = frame.hinges.find(({ hinge }) => hinge.id === id)!;
    const bend = Math.abs(bond.angle);
    if (bend < 0.035 || bend > Math.PI - 0.035 || reduced
      || !visible.some(({ panel }) => panel === bond.hinge.a || panel === bond.hinge.b)) {
      if (!node.hidden) node.hidden = true;
      continue;
    }
    const [start, end] = bond.edgeA;
    const e = unit(sub(end, start));
    const origin = add(start, scale(e, offset));
    const crossAxis = bond.hinge.axis === 'x' ? 'y' : 'x';
    const a = scale(frame.panels[bond.hinge.a].matrix[crossAxis], -1);
    const b = frame.panels[bond.hinge.b].matrix[crossAxis];
    const x = unit(sub(b, a));
    const z = unit(add(a, b));
    // Both glued edges lie on the engine's panels. Their bisector and actual
    // dihedral supply the V-fold's local reference frame.
    const phi = Math.acos(clamp(dot(a, b), -1, 1));
    const base = camera.project(origin);
    const axis = (v: Vec3) => [
      dot(camera.right, v) * camera.scale / MM,
      dot(camera.down, v) * camera.scale / MM,
      dot(camera.normal, v) * camera.scale / MM, 0,
    ];
    node.style.transform = `matrix3d(${[...axis(x), ...axis(e), ...axis(z), base.x, base.y, base.z, 1].join(',')})`;
    drawPopUp(node.firstElementChild as HTMLElement, phi, SPEC, { x: dot(LIGHT, x), y: dot(LIGHT, e), z: dot(LIGHT, z) });
    if (node.hidden) node.hidden = false;
  }
}
