import { marginalia } from '../content/model';
import type { Plate, PlateKind } from '../content/imposition';
import { tx } from '../i18n';
import { CreaseGraphics, PlateHead, PlateNumber, RunningFoot } from './Furniture';
import { ContactPlate, CoverPlate, GuidePlate, LanguagesPlate, ScholarshipsPlate, SpotlightPlate } from './Plates';
import type { FaceProps } from './types';
import { SectionPlate } from './SectionCompositions';
import { faceGrid } from './grid';
import { LazyFaceGraffiti, useUvNoteProps } from '../shell/uvLazy';
import { NOTE_FACES } from '../uv/notes';
import './faces.css';
import './compositions.css';

const plates: Record<PlateKind, React.ComponentType<FaceProps & { plate: Plate }>> = {
  cover: CoverPlate, guide: GuidePlate, scholarships: ScholarshipsPlate, section: SectionPlate,
  spotlight: SpotlightPlate, languages: LanguagesPlate, podcast: SpotlightPlate, contact: ContactPlate,
};


export function RectoFace({ plate, entries, order, ...props }: FaceProps & {
  plate: Plate; entries: string[]; order: number;
}) {
  const { lang, state, reading, light } = props;
  const open = state === 'reading' && reading && entries.includes(reading) ? reading : undefined;
  const Content = plates[plate.kind];
  const note = marginalia[NOTE_FACES.indexOf(plate.face)];
  const uvNoteProps = useUvNoteProps(plate.face, Boolean(note) && light === 'uv');
  // While a dossier is out on the galley, its title stays marked on the face.
  return <div className="hf-face" style={faceGrid} lang={lang} data-recto={plate.face} data-light={light}
    data-state={state} data-reading-entry={open}>
    <div className="hf-list-layer">
      <CreaseGraphics face={plate.face} />
      <PlateNumber order={order} />
      {plate.kind !== 'cover' && <PlateHead plate={plate} lang={lang} />}
      <Content {...props} plate={plate} />
      <RunningFoot plate={plate} lang={lang} />
      {note && <p data-uv-ink {...uvNoteProps}>{tx(note.text, lang)}</p>}
    </div>
    {light === 'uv' && <LazyFaceGraffiti face={plate.face} lang={lang} />}
  </div>;
}
