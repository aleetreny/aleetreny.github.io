import { memo, type ComponentType } from 'react';
import { marginalia } from '../content/model';
import type { Plate, PlateKind } from '../content/imposition';
import { tx } from '../i18n';
import { CreaseGraphics, PlateHead, PlateNumber, RunningFoot } from './Furniture';
import { ContactPlate, CoverPlate, GuidePlate, LanguagesPlate, ScholarshipsPlate, SpotlightPlate } from './Plates';
import type { FaceProps } from './types';
import { SectionPlate } from './SectionCompositions';
import { faceGrid } from './grid';
import { FaceGraffiti, noteProps } from '../uv/Graffiti';
import { NOTE_FACES } from '../uv/recipes';
import './faces.css';
import './compositions.css';

type PrintProps = Omit<FaceProps, 'light'> & { plate: Plate };
const plates: Record<PlateKind, ComponentType<PrintProps>> = {
  cover: CoverPlate, guide: GuidePlate, scholarships: ScholarshipsPlate, section: SectionPlate,
  spotlight: SpotlightPlate, languages: LanguagesPlate, podcast: SpotlightPlate, contact: ContactPlate,
};

// The printed contents are the same in day and UV. Keep their React tree
// intact when only the lighting and the graffiti change.
const FacePrint = memo(function FacePrint({ order, ...props }: PrintProps & { order: number }) {
  const { plate, lang } = props;
  const Content = plates[plate.kind];
  return <>
    <CreaseGraphics face={plate.face} />
    <PlateNumber order={order} />
    {plate.kind !== 'cover' && <PlateHead plate={plate} lang={lang} />}
    <Content {...props} />
    <RunningFoot plate={plate} lang={lang} />
  </>;
});

export function RectoFace({ plate, entries, order, light, ...props }: FaceProps & {
  plate: Plate; entries: string[]; order: number;
}) {
  const { lang, state, reading } = props;
  const open = state === 'reading' && reading && entries.includes(reading) ? reading : undefined;
  const note = marginalia[NOTE_FACES.indexOf(plate.face)];
  // While a dossier is out on the galley, its title stays marked on the face.
  return <div className="hf-face" style={faceGrid} lang={lang} data-recto={plate.face} data-light={light}
    data-state={state} data-reading-entry={open}>
    <div className="hf-list-layer">
      <FacePrint {...props} plate={plate} order={order} />
      {note && <p data-uv-ink {...(light === 'uv' ? noteProps(plate.face) : {})}>{tx(note.text, lang)}</p>}
    </div>
    {light === 'uv' && <FaceGraffiti face={plate.face} lang={lang} />}
  </div>;
}
