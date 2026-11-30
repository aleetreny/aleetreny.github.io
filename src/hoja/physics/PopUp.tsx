import type { ReactNode } from 'react';
import { INK, LIGHT, MM, PAPER } from '../tokens';
import { popUpPose, visibleLambert, type PopUpSpec } from './popUpMath';
import type { Vector } from './geometry';

export type PopUpProps = { phi: number; spec: PopUpSpec; children: ReactNode; light?: Vector };
const SIDES = ['left', 'right'] as const;

function leafStyles(phi: number, spec: PopUpSpec, light: Vector) {
  const pose = popUpPose(phi, spec);
  return SIDES.map((side) => ({
    transform: `matrix3d(${pose[side].join(',')})`,
    shade: 0.25 * (1 - visibleLambert(side === 'left' ? pose.leftNormal : pose.rightNormal, light)),
  }));
}

/** The engine supplies these angles on its own frame clock. */
export function drawPopUp(element: HTMLElement, phi: number, spec: PopUpSpec, light: Vector) {
  leafStyles(phi, spec, light).forEach(({ transform, shade }, i) => {
    const leaf = element.children[i] as HTMLElement;
    leaf.style.transform = transform;
    leaf.style.setProperty('--pop-up-shade', String(shade));
  });
}

/** Position the zero-size origin at the base hinge. Author one piece of SVG
 * artwork in an absolute box of lengthMm × 2·lengthMm (in world CSS px).
 * Its horizontal centreline is the shared spine. The two triangles are
 * trimmed from opposite sides of that artwork, with the artwork at x ≥ 0. */
export function PopUp({ phi, spec, children, light = LIGHT }: PopUpProps) {
  const leaves = leafStyles(phi, spec, light);
  const size = spec.lengthMm * MM;
  return (
    <div aria-hidden="true" style={{ position: 'absolute', width: 0, height: 0, transformStyle: 'preserve-3d', pointerEvents: 'none' }}>
      {SIDES.map((side, i) => {
        const angle = spec.glueAngles[i];
        const sign = i === 0 ? -1 : 1;
        const { transform, shade } = leaves[i];
        const glueX = size * Math.cos(angle);
        const left = Math.min(0, glueX);
        const polygon = `polygon(${-left}px ${size}px, ${size - left}px ${size}px, ${glueX - left}px ${size * (1 + sign * Math.sin(angle))}px)`;
        return (
          <div key={side} style={{ position: 'absolute', transformOrigin: '0 0', transformStyle: 'preserve-3d',
            transform, '--pop-up-shade': shade } as React.CSSProperties}>
            <div style={{ position: 'absolute', top: -size, left, width: size - left, height: 2 * size, background: PAPER, clipPath: polygon }}>
              <div style={{ position: 'absolute', left: -left, width: size, height: 2 * size }}>{children}</div>
              <div style={{ position: 'absolute', inset: 0, background: INK.navy, opacity: 'var(--pop-up-shade)', mixBlendMode: 'multiply' }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
