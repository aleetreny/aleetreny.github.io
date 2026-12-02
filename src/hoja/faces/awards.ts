import type { Card } from '../content/model';
import { bi, tx, type Bi, type Lang } from '../i18n';
import kareemaLogo from './assets/fundacion-kareema.svg';
import telefonicaLogo from './assets/fundacion-telefonica.svg';

export function ownerIdentity(card: Card, lang: Lang) {
  return card.tags?.map((tag) => tx(tag && typeof tag === 'object' && 'label' in tag ? tag.label : tag, lang)).join(' · ') ?? '';
}

// What each award is, from the funders' own terms (fguma.es/becas-talento,
// fundaciontelefonica.com/becas), and the year it was won.
export const AWARDS: Record<string, { logo: string; year: string; programme: Bi; line: Bi }> = {
  'kareema-scholarship': {
    logo: kareemaLogo,
    year: '2025',
    programme: bi('Becas Talento · Fundación Kareema y Universidad de Málaga', 'Talent Scholarships · Fundación Kareema and University of Málaga'),
    line: bi(
      'Un máster a tiempo completo en cualquier universidad del mundo para graduados de la UMA menores de 25. Dan tres al año y una fue a parar aquí.',
      'A full-time master’s at any university in the world for University of Málaga graduates under 25. They award three a year, and one landed here.',
    ),
  },
  'telefonica-scholarship': {
    logo: telefonicaLogo,
    year: '2026',
    programme: bi('Becas Fundación Telefónica · primera edición', 'Fundación Telefónica Scholarships · first edition'),
    line: bi(
      'Cincuenta becas en toda España para especializarse en tecnología con un máster en un centro de prestigio internacional. Una de ellas lleva mi nombre.',
      'Fifty grants across Spain to specialise in technology through a master’s at a leading international institution. One of them has my name on it.',
    ),
  },
};
