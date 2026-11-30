import { useLayoutEffect, useRef, useState } from 'react';
import { entryBySlug, marginalia } from '../content/model';
import type { Plate, PlateKind } from '../content/imposition';
import { CvFace } from '../cv';
import { tx } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import { Dossier } from '../reader/Dossier';
import { prepareReprint, type Reprint } from '../reader/reprint';
import { CreaseGraphics, PlateHead, PlateNumber, RunningFoot } from './Furniture';
import { ContactPlate, CoverPlate, LanguagesPlate, ScholarshipsPlate, SpotlightPlate } from './Plates';
import type { FaceProps } from './types';
import { SectionPlate } from './SectionCompositions';
import { faceGrid } from './grid';
import './faces.css';
import './compositions.css';

const plates: Record<PlateKind, React.ComponentType<FaceProps & { plate: Plate }>> = {
  cover: CoverPlate, cv: CvFace, scholarships: ScholarshipsPlate, section: SectionPlate,
  spotlight: SpotlightPlate, languages: LanguagesPlate, podcast: SpotlightPlate, contact: ContactPlate,
};

const noteFaces: RectoFaceId[] = ['B2', 'C1', 'C3', 'A4', 'D3', 'C4'];

export function RectoFace({ plate, entries, order, ...props }: FaceProps & {
  plate: Plate; entries: string[]; order: number;
}) {
  const { lang, state, reading, light } = props;
  const slug = state === 'reading' && reading && entries.includes(reading) ? reading : null;
  const [shown, setShown] = useState(slug);
  // Retain the previous print for closing. Swap synchronously for direct links and next/previous.
  if (slug && shown !== slug) setShown(slug);
  const shownEntry = shown && entryBySlug(shown);

  const face = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const dossier = useRef<HTMLElement>(null);
  const transition = useRef<Reprint | null>(null);
  const hadFocus = useRef(false);

  useLayoutEffect(() => {
    if (!face.current || !list.current || !dossier.current || !shown) return;
    const print = prepareReprint(face.current, list.current, dossier.current, shown);
    transition.current = print;
    return () => {
      print.dispose();
      transition.current = null;
    };
  }, [shown, lang]);

  useLayoutEffect(() => {
    transition.current?.run(!!slug);
    if (slug) {
      dossier.current?.focus({ preventScroll: true });
      hadFocus.current = true;
    } else if (hadFocus.current) {
      const title = Array.from(list.current?.querySelectorAll<HTMLElement>('[data-read-title]') ?? [])
        .find((item) => item.dataset.readTitle === shown);
      title?.closest('button')?.focus({ preventScroll: true });
      hadFocus.current = false;
    }
  }, [slug, shown, lang]);

  const Content = plates[plate.kind];
  const note = marginalia[noteFaces.indexOf(plate.face)];
  return <div className="hf-face" style={faceGrid} ref={face} lang={lang} data-recto={plate.face} data-light={light}>
    <div className="hf-list-layer" ref={list} inert={!!slug}>
      <CreaseGraphics face={plate.face} />
      {plate.kind !== 'cv' && <PlateNumber order={order} />}
      {plate.kind !== 'cover' && plate.kind !== 'cv' && <PlateHead plate={plate} lang={lang} />}
      <Content {...props} plate={plate} />
      {plate.kind !== 'cv' && <RunningFoot plate={plate} lang={lang} />}
      {note && <p data-uv-ink>{tx(note.text, lang)}</p>}
    </div>
    {shownEntry && <Dossier entry={shownEntry} entries={entries} face={plate.face} lang={lang}
      open={!!slug} onRead={props.onRead} region={dossier} />}
  </div>;
}
