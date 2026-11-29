import { FACE_GRID, mm, SPRING } from '../tokens';

const BASELINE = mm(FACE_GRID.baseline);
const STEP = 1 / 120;
const DURATION = 820;
const FRAME_COUNT = Math.ceil(DURATION / 1000 / STEP);
const { stiffness, damping, mass } = SPRING.settle;

function spring(at: number) {
  // SPRING.settle is underdamped. Sample its response from rest, then
  // give WAAPI only linear intervals between the physics samples.
  if (at <= 0) return 0;
  const decay = damping / (2 * mass);
  const frequency = Math.sqrt(stiffness / mass - decay * decay);
  if (at >= .68) return 1;
  return 1 - Math.exp(-decay * at) * (Math.cos(frequency * at) + decay / frequency * Math.sin(frequency * at));
}

function frames(draw: (time: number) => Keyframe) {
  return Array.from({ length: FRAME_COUNT + 1 }, (_, index) =>
    draw(index / FRAME_COUNT * DURATION / 1000),
  );
}

function opacity(progress: number) {
  return Math.min(1, Math.max(0, progress));
}

function position(element: HTMLElement, face: HTMLElement) {
  let x = 0;
  let y = 0;
  let parent: HTMLElement | null = element;
  while (parent && parent !== face) {
    x += parent.offsetLeft;
    y += parent.offsetTop;
    parent = parent.offsetParent instanceof HTMLElement ? parent.offsetParent : null;
  }
  return { x, y };
}

export type Reprint = {
  run: (open: boolean) => void;
  dispose: () => void;
};

export function prepareReprint(face: HTMLElement, list: HTMLElement, dossier: HTMLElement, slug: string): Reprint {
  const animations: Animation[] = [];
  const marks: HTMLElement[] = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const source = Array.from(list.querySelectorAll<HTMLElement>('[data-read-title]'))
    .find((item) => item.dataset.readTitle === slug);
  const destination = dossier.querySelector<HTMLElement>('[data-dossier-title]')!;
  const travel = !!source && !reduced;

  const animate = (element: HTMLElement, draw: (time: number) => Keyframe) => {
    const animation = element.animate(frames(draw), {
      duration: reduced ? 170 : DURATION, fill: 'both', easing: 'linear',
    });
    animation.pause();
    animation.currentTime = 0;
    animations.push(animation);
  };

  const rows = [...list.querySelectorAll<HTMLElement>('[data-list-line]')];
  animate(list, (time) => ({ opacity: 1 - opacity(spring(time * 1.25)) }));
  rows.forEach((row, i) => animate(row, (time) => {
    const progress = spring(time - i * .014);
    return {
      opacity: 1 - opacity(progress),
      transform: reduced ? 'none' : `translateY(${-(BASELINE / 2) * progress}px)`,
    };
  }));

  // Give each visible baseline its own impression. The clipped copies are
  // inert and leave the original text, selection and links in the document.
  const optics = dossier.querySelector<HTMLElement>('.hoja-roller-edges');
  if (optics) animate(optics, (time) => ({ opacity: opacity(spring(time - (reduced ? 0 : .36))) }));
  const lines = [...dossier.querySelectorAll<HTMLElement>('[data-ink-line]')];
  let lineIndex = 0;
  let copies = 0;
  for (const line of lines) {
    const prose = line.querySelector<HTMLElement>('.hf-prose-text');
    const baseline = prose ? parseFloat(getComputedStyle(prose).lineHeight) : 0;
    const count = prose && baseline > 0 ? Math.round(prose.offsetHeight / baseline) : 1;
    const delay = (index: number) => reduced ? 0 : .12 + Math.min(index, 37) * .010;
    const setInk = (node: HTMLElement, index: number) => animate(node, (time) => {
      if (time >= DURATION / 1000) return { opacity: 1, transform: 'none' };
      const progress = spring(time - delay(index));
      return {
        opacity: opacity(progress),
        transform: reduced ? 'none' : `translateY(${BASELINE * (1 - progress)}px)`,
      };
    });

    if (prose && count > 1 && !reduced && copies + count <= 45) {
      const catchup = delay(lineIndex + count - 1) + .18;
      animate(prose, (time) => ({ opacity: time >= DURATION / 1000 ? 1 : opacity(spring(time - catchup)) }));
      for (let i = 0; i < count; i++) {
        const copy = prose.cloneNode(true) as HTMLElement;
        copy.className = 'hf-prose-copy';
        copy.style.inset = `${prose.offsetTop}px auto auto ${prose.offsetLeft}px`;
        copy.style.width = getComputedStyle(prose).width;
        copy.inert = true;
        copy.setAttribute('aria-hidden', 'true');
        // The mask is static. Only opacity and position change during a reprint.
        copy.style.clipPath = `inset(${i * baseline}px 0 ${Math.max(0, (count - i - 1) * baseline)}px 0)`;
        line.append(copy);
        marks.push(copy);
        animate(copy, (time) => ({
          opacity: time >= DURATION / 1000 ? 0 : opacity(spring(time - delay(lineIndex + i))) * (1 - opacity(spring(time - catchup))),
          transform: `translateY(${BASELINE * (1 - spring(time - delay(lineIndex + i)))}px)`,
        }));
      }
      copies += count;
    } else {
      setInk(line, lineIndex);
    }
    lineIndex += Math.max(1, count);
  }
  // At handoff both impressions are at the same position and scale. Keeping
  // only one visible avoids printing two baselines during the crossover.
  const handoff = .52;
  animate(destination, (time) => ({ opacity: travel ? Number(time >= handoff) : opacity(spring(time - .08)) }));

  if (travel && source) {
    const from = position(source, face);
    const to = position(destination, face);
    const endStyle = getComputedStyle(destination);
    const scale = parseFloat(getComputedStyle(source).fontSize) / parseFloat(endStyle.fontSize);
    const twin = document.createElement('span');
    twin.className = 'hf-ink-title';
    twin.setAttribute('aria-hidden', 'true');
    twin.textContent = destination.textContent;
    Object.assign(twin.style, {
      left: `${to.x}px`, top: `${to.y}px`, width: `${destination.offsetWidth}px`,
      font: endStyle.font, letterSpacing: endStyle.letterSpacing,
    });
    face.append(twin);
    marks.push(twin);
    animate(source, (time) => ({ opacity: 1 - opacity(spring(time)) }));
    animate(twin, (time) => {
      const progress = time >= handoff ? 1 : spring(time);
      const k = scale + (1 - scale) * progress;
      return {
        opacity: time >= handoff ? 0 : opacity(spring(time * 2)),
        color: `color-mix(in srgb, var(--ink-navy) ${opacity(progress) * 100}%, var(--ink-blue))`,
        transform: `translate(${(from.x - to.x) * (1 - progress)}px, ${(from.y - to.y) * (1 - progress)}px) scale(${k})`,
      };
    });
  }

  return {
    run(open) {
      for (const animation of animations) {
        animation.updatePlaybackRate(open ? 1 : -1);
        animation.play();
      }
    },
    dispose() {
      animations.forEach((animation) => animation.cancel());
      marks.forEach((mark) => mark.remove());
    },
  };
}
