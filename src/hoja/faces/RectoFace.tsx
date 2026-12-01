import { marginalia } from '../content/model';
import type { Plate, PlateKind } from '../content/imposition';
import { tx } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import { CreaseGraphics, PlateHead, PlateNumber, RunningFoot } from './Furniture';
import { ContactPlate, CoverPlate, GuidePlate, LanguagesPlate, ScholarshipsPlate, SpotlightPlate } from './Plates';
import type { FaceProps } from './types';
import { SectionPlate } from './SectionCompositions';
import { faceGrid } from './grid';
import { FaceGraffiti, noteStyle } from '../uv/Graffiti';
import './faces.css';
import './compositions.css';

const plates: Record<PlateKind, React.ComponentType<FaceProps & { plate: Plate }>> = {
  cover: CoverPlate, guide: GuidePlate, scholarships: ScholarshipsPlate, section: SectionPlate,
  spotlight: SpotlightPlate, languages: LanguagesPlate, podcast: SpotlightPlate, contact: ContactPlate,
};

const noteFaces: RectoFaceId[] = ['B2', 'C1', 'C3', 'A4', 'D3', 'C4'];

export function RectoFace({ plate, entries, order, ...props }: FaceProps & {
  plate: Plate; entries: string[]; order: number;
}) {
  const { lang, state, reading, light } = props;
  const open = state === 'reading' && reading && entries.includes(reading) ? reading : undefined;
  const Content = plates[plate.kind];
  const note = marginalia[noteFaces.indexOf(plate.face)];
  // While a dossier is out on the galley, its title stays marked on the face.
  return <div className="hf-face" style={faceGrid} lang={lang} data-recto={plate.face} data-light={light}
    data-reading-entry={open}>
    <div className="hf-list-layer">
      <CreaseGraphics face={plate.face} />
      <PlateNumber order={order} />
      {plate.kind !== 'cover' && <PlateHead plate={plate} lang={lang} />}
      <Content {...props} plate={plate} />
      <RunningFoot plate={plate} lang={lang} />
      {note && <p data-uv-ink style={light === 'uv' ? noteStyle(plate.face) : undefined}>{tx(note.text, lang)}</p>}
    </div>
    {light === 'uv' && <FaceGraffiti face={plate.face} lang={lang} />}
  </div>;
}
