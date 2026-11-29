import type { ReactNode } from 'react';
import { INK, LIGHT, MM, PAPER } from '../tokens';
import { popUpPose, visibleLambert, type PopUpSpec } from './popUpMath';
import type { Vector } from './geometry';

export type PopUpProps = { phi: number; spec: PopUpSpec; children: ReactNode; light?: Vector };

/** Position the zero-size origin at the base hinge. Author one piece of SVG
 * artwork in an absolute box of lengthMm × 2·lengthMm (in world CSS px).
 * Its horizontal centreline is the shared spine. The two triangles are
 * trimmed from opposite sides of that artwork, with the artwork at x ≥ 0. */
export function PopUp({ phi, spec, children, light = LIGHT }: PopUpProps) {
  const pose = popUpPose(phi, spec);
  const size = spec.lengthMm * MM;
  return (
    <div aria-hidden="true" style={{ position: 'absolute', width: 0, height: 0, transformStyle: 'preserve-3d', pointerEvents: 'none' }}>
      {(['left', 'right'] as const).map((side, i) => {
        const angle = spec.glueAngles[i];
        const sign = i === 0 ? -1 : 1;
        const normal = i === 0 ? pose.leftNormal : pose.rightNormal;
        const shade = 0.25 * (1 - visibleLambert(normal, light));
        const polygon = `polygon(0 ${size}px, ${size}px ${size}px, ${size * Math.cos(angle)}px ${size * (1 + sign * Math.sin(angle))}px)`;
        return (
          <div key={side} style={{ position: 'absolute', transformOrigin: '0 0', transformStyle: 'preserve-3d',
            transform: `matrix3d(${pose[side].join(',')})` }}>
            <div style={{ position: 'absolute', top: -size, width: size, height: 2 * size, background: PAPER, clipPath: polygon }}>
              {children}
              <div style={{ position: 'absolute', inset: 0, background: INK.navy, opacity: shade, mixBlendMode: 'multiply' }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
