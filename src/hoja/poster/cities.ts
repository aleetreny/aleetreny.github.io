// Every city on the maps, each with one photograph of its own.
//
// A city is shown once, whatever the year or how many trips passed through
// it. Its photograph is either a local one (scripts/hoja/place-photos.mjs,
// `local:places/<file>`) or the photograph of the passport stamp that named
// it (`stamp`). WGS84 [longitude, latitude]: city centres, or where the photo
// was taken when the place is a region.

export type CityDef = {
  es: string;
  en?: string;
  lon: number;
  lat: number;
  /** ISO 3166 alpha-2 of the country. */
  code: string;
  /** A local photograph (file name) or the stamp whose photograph it keeps. */
  photo: { file: string } | { stamp: string };
};

const local = (file: string) => ({ file });
const stamp = (id: string) => ({ stamp: id });
const c = (es: string, code: string, lon: number, lat: number, photo: CityDef['photo'], en?: string): CityDef =>
  ({ es, en, code, lon, lat, photo });

export const COUNTRY_NAMES: Readonly<Record<string, { es: string; en: string }>> = {
  ES: { es: 'España', en: 'Spain' },
  MA: { es: 'Marruecos', en: 'Morocco' },
};

/** The owner's country tier list, best first. Spain is home and stays out. */
export const TIERS: readonly { tier: string; label: { es: string; en: string }; codes: readonly string[] }[] = [
  { tier: 'S', label: { es: 'Me mudaba mañana', en: 'Moving there tomorrow' }, codes: ['NO', 'IS', 'CH'] },
  { tier: 'A', label: { es: 'Tremendo', en: 'Unreal' }, codes: ['AR', 'TH', 'BR', 'HR', 'SI', 'FI', 'JP'] },
  { tier: 'B', label: { es: 'Fino', en: 'Decent' },
    codes: ['CA', 'AW', 'MT', 'CW', 'BS', 'NL', 'US', 'PT', 'LI', 'SK', 'IT', 'GR', 'AT', 'KR'] },
  { tier: 'C', label: { es: 'Mid', en: 'Mid' },
    codes: ['BE', 'DE', 'PL', 'LT', 'FR', 'HU', 'MA', 'SE', 'TR', 'RO', 'LV', 'GB', 'CZ', 'DK'] },
  { tier: 'D', label: { es: 'Ni regalado', en: 'Not even for free' }, codes: ['CY', 'PY', 'BG', 'AE', 'GE', 'AM'] },
];

export const CITIES: readonly CityDef[] = [
  // Spain
  c('Málaga', 'ES', -4.42, 36.72, local('IMG_1722725347583.jpeg')),
  c('Madrid', 'ES', -3.70, 40.42, local('IMG_8135.jpeg')),
  c('Barcelona', 'ES', 2.17, 41.39, local('IMG_8769.jpeg')),
  c('Asturias', 'ES', -6.65, 43.57, local('IMG_0063.jpeg')),
  c('A Coruña', 'ES', -8.40, 43.36, local('IMG_2739.jpeg')),
  c('Santiago de Compostela', 'ES', -8.54, 42.88, local('IMG_1733606974437.jpeg')),
  c('Albacete', 'ES', -1.86, 38.99, local('IMG_1755.jpeg')),
  c('Ibiza', 'ES', 1.43, 38.91, local('IMG_1690455885253.jpeg')),
  c('Tarifa', 'ES', -5.60, 36.01, local('IMG_1693418099620.jpeg')),
  c('Almería', 'ES', -2.46, 36.84, local('IMG_8516.jpeg')),
  c('Gran Canaria', 'ES', -15.60, 27.96, local('IMG_8529.jpeg')),
  // Italy
  c('Cerdeña', 'IT', 9.12, 40.32, stamp('stamp-py'), 'Sardinia'),
  c('Roma', 'IT', 12.50, 41.90, local('IMG_1819.jpeg'), 'Rome'),
  c('Venecia', 'IT', 12.34, 45.44, stamp('stamp-mta1hqo4'), 'Venice'),
  c('Bolonia', 'IT', 11.34, 44.49, local('IMG_1700319515597.jpeg'), 'Bologna'),
  c('Milán', 'IT', 9.19, 45.46, local('IMG_2239.jpeg'), 'Milan'),
  // Portugal
  c('Lisboa', 'PT', -9.14, 38.72, local('IMG_1211.jpeg'), 'Lisbon'),
  c('Azores', 'PT', -25.67, 37.74, stamp('stamp-be')),
  // France
  c('Estrasburgo', 'FR', 7.75, 48.58, stamp('stamp-fr'), 'Strasbourg'),
  c('Annecy', 'FR', 6.13, 45.90, stamp('stamp-mta2lryo')),
  // United Kingdom
  c('Londres', 'GB', -0.13, 51.51, local('london-camden.jpg'), 'London'),
  c('Oxford', 'GB', -1.26, 51.75, local('IMG_3690.jpeg')),
  c('Cambridge', 'GB', 0.12, 52.21, stamp('stamp-mta353gv')),
  // Belgium, Netherlands
  c('Bruselas', 'BE', 4.35, 50.85, local('IMG_1032.jpeg'), 'Brussels'),
  c('Brujas', 'BE', 3.22, 51.21, stamp('stamp-mta1h7t1'), 'Bruges'),
  c('Ámsterdam', 'NL', 4.89, 52.37, stamp('stamp-mta1hesl'), 'Amsterdam'),
  // Switzerland, Liechtenstein
  c('Ginebra', 'CH', 6.14, 46.20, stamp('stamp-us'), 'Geneva'),
  c('Berna', 'CH', 7.45, 46.95, stamp('stamp-mta2lclk'), 'Bern'),
  c('Zúrich', 'CH', 8.54, 47.37, local('IMG_7691.jpeg'), 'Zurich'),
  c('Basilea', 'CH', 7.59, 47.56, stamp('stamp-lt'), 'Basel'),
  c('Vaduz', 'LI', 9.52, 47.14, stamp('stamp-no')),
  // Germany
  c('Múnich', 'DE', 11.58, 48.14, local('IMG_1700923609305.jpeg'), 'Munich'),
  c('Friburgo', 'DE', 7.85, 48.00, stamp('stamp-bg'), 'Freiburg'),
  c('Ratisbona', 'DE', 12.10, 49.02, stamp('stamp-mta1hr7d'), 'Regensburg'),
  // Austria, Czechia, Slovakia, Hungary, Slovenia, Croatia
  c('Viena', 'AT', 16.37, 48.21, stamp('stamp-mt9wbhbx'), 'Vienna'),
  c('Innsbruck', 'AT', 11.39, 47.26, stamp('stamp-mta1hqvi')),
  c('Praga', 'CZ', 14.42, 50.09, stamp('stamp-mta1hqc8'), 'Prague'),
  c('Brno', 'CZ', 16.61, 49.20, stamp('stamp-mta178om')),
  c('Bratislava', 'SK', 17.11, 48.15, stamp('stamp-mta1heid')),
  c('Montes Tatras', 'SK', 20.13, 49.17, stamp('stamp-mta21ba2'), 'Tatra Mountains'),
  c('Budapest', 'HU', 19.04, 47.50, stamp('stamp-mta17dxj')),
  c('Liubliana', 'SI', 14.51, 46.05, local('IMG_1697905718708.jpeg'), 'Ljubljana'),
  c('Bled', 'SI', 14.11, 46.37, stamp('stamp-mta17etd')),
  c('Zagreb', 'HR', 15.98, 45.81, stamp('stamp-es')),
  c('Zadar', 'HR', 15.23, 44.12, stamp('stamp-mta2lbv8')),
  c('Split', 'HR', 16.44, 43.51, local('IMG_1717672895010.jpeg')),
  c('Dubrovnik', 'HR', 18.09, 42.65, local('IMG_1718109596882.jpeg')),
  // Nordics and the Baltics
  c('Copenhague', 'DK', 12.57, 55.68, local('IMG_1605.jpeg'), 'Copenhagen'),
  c('Billund', 'DK', 9.11, 55.73, stamp('stamp-mta1hf2m')),
  c('Estocolmo', 'SE', 18.07, 59.33, stamp('stamp-mta1yuq6'), 'Stockholm'),
  c('Bergen', 'NO', 5.32, 60.39, stamp('stamp-mtaa6tpb')),
  c('Helsinki', 'FI', 24.94, 60.17, local('IMG_5149.jpeg')),
  c('Rovaniemi', 'FI', 25.73, 66.50, local('IMG_1708083147408.jpeg')),
  c('Levi', 'FI', 24.80, 67.81, stamp('stamp-mtaa6ngn')),
  c('Reikiavik', 'IS', -21.90, 64.15, stamp('stamp-mta1zv02'), 'Reykjavík'),
  c('Riga', 'LV', 24.11, 56.95, stamp('stamp-it')),
  c('Vilna', 'LT', 25.28, 54.69, local('IMG_2316.jpeg'), 'Vilnius'),
  c('Kaunas', 'LT', 23.90, 54.90, stamp('stamp-hr')),
  c('Varsovia', 'PL', 21.01, 52.23, local('IMG_1702917729068.jpeg'), 'Warsaw'),
  c('Gdansk', 'PL', 18.65, 54.35, stamp('stamp-mta1zvad'), 'Gdańsk'),
  c('Cracovia', 'PL', 19.94, 50.06, stamp('stamp-mta2lcr4'), 'Kraków'),
  // South-east Europe and the Caucasus
  c('Bucarest', 'RO', 26.10, 44.43, local('IMG_1685365622573.jpeg'), 'Bucharest'),
  c('Transilvania', 'RO', 25.60, 45.65, stamp('stamp-ma'), 'Transylvania'),
  c('Varna', 'BG', 27.92, 43.22, stamp('stamp-pt')),
  c('Sofía', 'BG', 23.32, 42.70, local('IMG_3637.jpeg'), 'Sofia'),
  c('Corfú', 'GR', 19.92, 39.62, stamp('stamp-mta2lc1x'), 'Corfu'),
  c('La Valeta', 'MT', 14.51, 35.90, stamp('stamp-mta353nk'), 'Valletta'),
  c('Estambul', 'TR', 28.98, 41.01, local('IMG_3194.jpeg'), 'Istanbul'),
  c('Capadocia', 'TR', 34.83, 38.64, stamp('stamp-gr'), 'Cappadocia'),
  c('Nicosia', 'CY', 33.36, 35.17, stamp('stamp-mta1zvot')),
  c('Ereván', 'AM', 44.51, 40.18, stamp('stamp-mta21bix'), 'Yerevan'),
  c('Batumi', 'GE', 41.64, 41.65, local('IMG_0977.jpeg')),
  c('Kutaisi', 'GE', 42.70, 42.27, stamp('stamp-mta21ces')),
  c('Tiflis', 'GE', 44.83, 41.72, local('IMG_4868.jpeg'), 'Tbilisi'),
  // Asia and the Gulf
  c('Abu Dabi', 'AE', 54.37, 24.45, stamp('stamp-mtaa6vck'), 'Abu Dhabi'),
  c('Tokio', 'JP', 139.69, 35.69, local('IMG_5611.jpeg'), 'Tokyo'),
  c('Nikko', 'JP', 139.60, 36.75, local('IMG_1689406223815.jpeg')),
  c('Kioto', 'JP', 135.77, 35.01, stamp('stamp-ic'), 'Kyoto'),
  c('Nara', 'JP', 135.80, 34.69, local('IMG_1689822848568.jpeg')),
  c('Osaka', 'JP', 135.50, 34.69, local('IMG_1689838812111.jpeg')),
  c('Miyajima', 'JP', 132.32, 34.30, local('IMG_1689759810858.jpeg')),
  c('Seúl', 'KR', 126.98, 37.57, stamp('stamp-mta2lcd1'), 'Seoul'),
  c('Busan', 'KR', 129.08, 35.18, local('IMG_1710429645319.jpeg')),
  c('Gyeongju', 'KR', 129.21, 35.86, local('IMG_1710477677945.jpeg')),
  c('Bangkok', 'TH', 100.50, 13.76, local('IMG_0106.jpeg')),
  c('Chiang Mai', 'TH', 98.99, 18.79, stamp('stamp-mta9u2ay')),
  c('Ko Phangan', 'TH', 100.03, 9.74, local('IMG_1582.jpeg')),
  c('Krabi', 'TH', 98.91, 8.09, local('IMG_8724.jpeg')),
  // The Americas
  c('Nueva York', 'US', -74.01, 40.71, local('IMG_1713312231553.jpeg'), 'New York'),
  c('Boston', 'US', -71.06, 42.36, local('IMG_1713652166132.jpeg')),
  c('Washington D. C.', 'US', -77.04, 38.91, local('IMG_1712962905626.jpeg')),
  c('Miami', 'US', -80.19, 25.77, stamp('stamp-sk')),
  c('Niágara', 'CA', -79.08, 43.09, local('IMG_1713394342543.jpeg'), 'Niagara Falls'),
  c('Toronto', 'CA', -79.38, 43.65, stamp('stamp-mta2lcwo')),
  c('Montreal', 'CA', -73.57, 45.50, local('IMG_1713567869825.jpeg')),
  c('CocoCay', 'BS', -77.94, 25.82, stamp('stamp-uk')),
  c('Oranjestad', 'AW', -70.03, 12.52, stamp('stamp-at')),
  c('Willemstad', 'CW', -68.93, 12.11, stamp('stamp-cz')),
  c('Río de Janeiro', 'BR', -43.17, -22.91, stamp('stamp-mta9u1is'), 'Rio de Janeiro'),
  c('São Paulo', 'BR', -46.63, -23.55, stamp('stamp-mta9u1yc')),
  c('Asunción', 'PY', -57.64, -25.28, local('IMG_1755978109284.jpeg')),
  c('Jujuy', 'AR', -65.30, -24.19, local('IMG_1757364211306.jpeg')),
  c('Mendoza', 'AR', -68.83, -32.89, local('IMG_7098.jpeg')),
  c('Buenos Aires', 'AR', -58.38, -34.60, local('IMG_1757610405329.jpeg')),
  c('Ushuaia', 'AR', -68.30, -54.81, stamp('stamp-mta9tzv6')),
];
