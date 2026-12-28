import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');

const SNAPSHOT_DIR = resolve(ROOT, 'src/hoja/content/snapshot');
const ENTRIES_PATH = resolve(SNAPSHOT_DIR, 'entries.json');
const SETTINGS_PATH = resolve(SNAPSHOT_DIR, 'settings.json');
const IMAGES_PATH = resolve(SNAPSHOT_DIR, 'images.json');
const SECTION_DATA_PATH = resolve(ROOT, 'src/hoja/faces/sectionData.ts');
const AWARDS_PATH = resolve(ROOT, 'src/hoja/faces/awards.ts');
const CITIES_PATH = resolve(ROOT, 'src/hoja/poster/cities.ts');
const LANDSCAPE_PATH = resolve(ROOT, 'src/hoja/poster/landscape.ts');

const PUBLIC_DIR = resolve(ROOT, 'public');
const PROJECT_DASHBOARDS_PATH = resolve(PUBLIC_DIR, 'jb/img/manifest.json');

/** Exact official arXiv / thesis titles, authorship, and concise formal summaries from the CV.
 *  Any newly-added research entry without an override falls back to entries.json. */
const RESEARCH_CANONICAL = {
  'investigacion-trampas': {
    title: {
      en: 'Five measurement traps that can manufacture an AI era in bibliometric data',
      es: 'Five measurement traps that can manufacture an AI era in bibliometric data',
    },
    authors: 'Alejandro Treny Ortega',
    summary: {
      en: 'Audited five measurement biases in OpenAlex, PubMed, ClinicalTrials.gov and SciNet; showed that apparent shifts can reverse.',
      es: 'Auditoría de cinco sesgos de medición en OpenAlex, PubMed, ClinicalTrials.gov y SciNet; muestra que cambios aparentes pueden invertirse.',
    },
  },
  'investigacion-provincias': {
    title: {
      en: 'Do provincial lines make regions or follow them? Evidence from Spain, France and Italy',
      es: 'Do provincial lines make regions or follow them? Evidence from Spain, France and Italy',
    },
    authors: 'Alejandro Treny Ortega',
    summary: {
      en: 'Modelled cross-border mobility at equal travel times in Spain and France; used Italian boundary changes to identify border effects.',
      es: 'Modelización de la movilidad interprovincial a igual tiempo de viaje en España y Francia; uso de cambios de límites en Italia para identificar efectos frontera.',
    },
  },
  'investigacion-atajos': {
    title: {
      en: "Spreading a Shortcut Can Reverse AdamW's Advantage over L2",
      es: "Spreading a Shortcut Can Reverse AdamW's Advantage over L2",
    },
    authors: 'Alejandro Treny Ortega',
    summary: {
      en: 'Tested how spurious-signal geometry changes AdamW and SGD robustness on image classification.',
      es: 'Evaluación de cómo la geometría de señales espurias altera la robustez de AdamW frente a SGD en clasificación de imágenes.',
    },
  },
  'investigacion-galaxias': {
    title: {
      en: 'When Does an E(2)-Steerable CNN Guarantee Invariant Galaxy Classification?',
      es: 'When Does an E(2)-Steerable CNN Guarantee Invariant Galaxy Classification?',
    },
    authors: 'Alejandro Treny Ortega',
    summary: {
      en: 'Identified aggregation and padding failures in equivariant CNNs; tested invariant readouts under rotations and reflections.',
      es: 'Identificación de fallos de agregación y padding en CNNs equivariantes; evaluación de readouts invariantes ante rotaciones y reflexiones.',
    },
  },
  'investigacion-articulo': {
    title: {
      en: 'How much does the map of science depend on the embedding model?',
      es: 'How much does the map of science depend on the embedding model?',
    },
    authors: 'Alejandro Treny Ortega',
    summary: {
      en: 'Compared ten embedding models on 500,000 papers; global geometry proved broadly stable, while local neighbourhoods varied considerably.',
      es: 'Comparación de diez modelos de embeddings sobre 500.000 artículos; la geometría global resulta estable, pero los vecindarios locales varían notablemente.',
    },
  },
  'mapping-science': {
    title: {
      en: 'Measuring the Shape of Science: Morphological Indicators and Evolution of Research Fields',
      es: 'Measuring the Shape of Science: Morphological Indicators and Evolution of Research Fields',
    },
    authors: 'Alejandro Treny Ortega',
    summary: {
      en: 'Mapped 241 subfields using SPECTER2 embeddings of 2.34 million OpenAlex papers; built a reproducible interactive science map.',
      es: 'Mapeo de 241 subcampos con embeddings SPECTER2 de 2,34 millones de artículos de OpenAlex y mapa interactivo reproducible de la ciencia.',
    },
  },
  'investigacion-ade': {
    title: {
      en: 'In-work poverty: the case of Spain',
      es: 'In-work poverty: the case of Spain',
    },
    authors: 'Ignacio Ortiz Serratosa, Alejandro Treny Ortega',
    summary: {
      en: 'Modelled wage, employment and household correlates of in-work poverty in EU-SILC/ECV 2024 using weighted statistics and logistic regression.',
      es: 'Modelización de los determinantes salariales, laborales y del hogar de la pobreza laboral en España (ECV/EU-SILC 2024) con estadística ponderada y regresión logística.',
    },
  },
  'investigacion-economia': {
    title: {
      en: 'Technological Innovation: Challenges and Opportunities for the Public Sector in the Age of AI and Automation',
      es: 'Innovación tecnológica: retos y oportunidades para el Sector Público en la era de la IA y la automatización',
    },
    authors: 'Ignacio Ortiz Serratosa, Alejandro Treny Ortega',
    summary: {
      en: 'Reviewed AI, automation, labour markets, inequality and EU public-sector responses.',
      es: 'Revisión sobre IA, automatización, mercado laboral, desigualdad y respuestas del sector público en la UE.',
    },
  },
};

/** Standardized official scholarship titles, subtitles, and official foundation URLs. */
const SCHOLARSHIPS_CANONICAL = {
  'telefonica-scholarship': {
    url: 'https://www.fundaciontelefonica.com/',
    title: {
      en: 'Fundación Telefónica Postgraduate Scholarship',
      es: 'Beca de Posgrado Fundación Telefónica',
    },
    subtitle: {
      en: 'Fundación Telefónica · Postgraduate studies in technology (1st ed.) · 2026',
      es: 'Fundación Telefónica · Estudios de posgrado en áreas tecnológicas (1.ª ed.) · 2026',
    },
    amount: {
      en: '€80,000',
      es: '80.000 €',
    },
  },
  'kareema-scholarship': {
    url: 'https://fundacion-kareema.org/',
    title: {
      en: 'Fundación Kareema – UMA Talent Scholarship',
      es: 'Beca Talento Fundación Kareema – UMA',
    },
    subtitle: {
      en: 'Fundación Kareema & University of Málaga (FGUMA) · International postgraduate studies · 2025',
      es: 'Fundación Kareema y Universidad de Málaga (FGUMA) · Estudios de posgrado internacionales · 2025',
    },
    amount: {
      en: '€45,000',
      es: '45.000 €',
    },
  },
};

/** Entries omitted from the public dossier catalogue (mirrors src/hoja/content/model.ts). */
const OFF_SHEET = new Set(['contact']);

/** Projects hidden from the Jon Barron homepage per owner preference. */
const HIDDEN_REPOS = new Set(['hollywood', 'cabicity', 'c2-practice-log']);

/** Supplemental published entries present on GitHub / CV but not yet in entries.json.
 *  Skipped automatically if the slug later appears in entries.json. */
const SUPPLEMENTAL_ENTRIES = [
  {
    id: 'supplemental-lottery-number-choice',
    slug: 'lottery-number-choice',
    status: 'published',
    title: {
      en: 'What people bet on after a number wins the lottery',
      es: 'Qué números juega la gente después de que salga uno en la lotería',
    },
    summary: {
      en: 'Looks at whether people avoid a lottery number that has just come up, and whether they care which lottery it came up in.',
      es: 'Mira si la gente evita un número que acaba de salir en la lotería, y si le importa en cuál de ellas salió.',
    },
    metadata: {
      group: 'research',
      order: -17,
      kicker: {
        en: 'Working paper',
        es: 'Documento de trabajo',
      },
      where: {
        en: 'University College London',
        es: 'University College London',
      },
      when: '2026',
    },
    blocks: [
      {
        id: 'lnc-1',
        type: 'text',
        position: 1,
        props: {
          text: {
            en: 'While I was putting together Lotteries of the World I ended up with a lot of draw records, and some of them also say how many people had bet on the number that won. So I got curious about something pretty simple: if a number came up yesterday, do people still play it today? And does it matter if it came up in their lottery or in a different one?',
            es: 'Montando Loterías del mundo acabé con un montón de registros de sorteos, y algunos dicen también cuántas apuestas llevaba el número que ganó. Y me entró una duda bastante simple: si un número salió ayer, ¿la gente lo sigue jugando hoy? ¿Y da igual que saliera en su lotería o en otra?',
          },
        },
      },
      {
        id: 'lnc-2',
        type: 'text',
        position: 2,
        props: {
          text: {
            en: 'China is a great place to check it, because two different lotteries draw three digits every day in almost the same way. When a digit had just come up in the same lottery, combinations with that digit got about 13% fewer bets. When it had come up in the other one, almost nothing changed. In Georgia and New Jersey I found something similar on average, although it is less clean there.',
            es: 'China es un sitio buenísimo para mirarlo, porque hay dos loterías distintas que sacan tres cifras cada día casi de la misma forma. Cuando una cifra acababa de salir en la misma lotería, las combinaciones que la llevaban recibían alrededor de un 13 % menos de apuestas. Cuando había salido en la otra, no cambiaba casi nada. En Georgia y Nueva Jersey sale algo parecido de media, aunque ahí es menos limpio.',
          },
        },
      },
      {
        id: 'lnc-3',
        type: 'text',
        position: 3,
        props: {
          text: {
            en: "What I can't tell you is why. Maybe people think the number has already had its turn, or maybe they just look at the last results of their own lottery and cross those numbers off. With sales alone both things look exactly the same. The paper is still a draft, and I will share it with the code when it is out.",
            es: 'Lo que no te puedo decir es por qué. Igual la gente piensa que a ese número ya le ha tocado, o igual solo mira los últimos resultados de su lotería y los va tachando. Con las ventas nada más, las dos cosas se ven exactamente igual. El artículo todavía es un borrador, y lo compartiré con el código cuando salga.',
          },
        },
      },
    ],
  },
  {
    id: 'supplemental-lotteries-of-the-world',
    slug: 'lotteries-of-the-world',
    status: 'published',
    title: {
      en: 'Lotteries of the World',
      es: 'Loterías del mundo',
    },
    summary: {
      en: 'Every national lottery in the world on a wheel. Spin it and Fortuna picks you a country.',
      es: 'Todas las loterías nacionales del mundo en una ruleta. Gírala y Fortuna te elige un país.',
    },
    metadata: {
      group: 'repos',
      order: -4,
      kicker: {
        en: 'Projects',
        es: 'Proyectos',
      },
      where: {
        en: 'Data & Culture',
        es: 'Datos y cultura',
      },
      when: '2026',
    },
    blocks: [
      {
        id: 'low-1',
        type: 'text',
        position: 1,
        props: {
          text: {
            en: 'Almost every country has a lottery, and each one has made it its own. In Spain children sing the numbers at Christmas, and in other places people look up their dreams in a book to decide what to play. I wanted to have all of that in one place, so I made this.',
            es: 'Casi todos los países tienen lotería, y cada uno la ha hecho suya. En España los niños cantan los números en Navidad, y en otros sitios la gente busca lo que ha soñado en un libro para decidir qué jugar. Me apetecía tener todo eso junto en un mismo sitio, así que hice esto.',
          },
        },
      },
      {
        id: 'low-2',
        type: 'text',
        position: 2,
        props: {
          text: {
            en: 'The home page is a wheel with 223 countries and territories. You spin it and Fortuna, who is blindfolded, picks one for you. Inside you find who runs the lottery and since when, its games and their odds, its customs and its most famous stories, some of them about people who cheated and some about people who simply did the maths.',
            es: 'La portada es una ruleta con 223 países y territorios. La giras y Fortuna, que va con los ojos vendados, te elige uno. Dentro está quién lleva la lotería y desde cuándo, sus juegos y qué probabilidad tienes de ganar, sus costumbres y sus historias más famosas, algunas de gente que hizo trampas y otras de gente que simplemente hizo bien las cuentas.',
          },
        },
      },
      {
        id: 'low-3',
        type: 'text',
        position: 3,
        props: {
          text: {
            en: "There are also more than three and a half million draws behind it, from 1812 until now. And yes, I looked for lucky numbers. There aren't any, sorry.",
            es: 'Detrás hay además más de tres millones y medio de sorteos, desde 1812 hasta hoy. Y sí, he buscado los números de la suerte. No hay, lo siento.',
          },
        },
      },
      {
        id: 'low-links',
        type: 'links',
        position: 4,
        props: {
          items: [
            [
              'Web',
              'https://aleetreny.github.io/lotteries-of-the-world/',
            ],
            [
              'GitHub',
              'https://github.com/aleetreny/lotteries-of-the-world',
            ],
            [
              'Zenodo',
              'https://doi.org/10.5281/zenodo.25611722',
            ],
          ],
        },
      },
    ],
  },
  {
    id: 'supplemental-osm-map-vs-street',
    slug: 'osm-map-vs-street',
    status: 'published',
    title: {
      en: 'New on the map, old on the street',
      es: 'Nuevos en el mapa, viejos en la calle',
    },
    summary: {
      en: 'Checks whether cafés, restaurants and bars newly added to OpenStreetMap were actually already open years earlier in municipal street surveys.',
      es: 'Comprueba si los bares, cafés y restaurantes que aparecen como nuevos en OpenStreetMap llevaban ya años abiertos según los censos municipales.',
    },
    metadata: {
      group: 'research',
      order: -16,
      kicker: {
        en: 'Working paper',
        es: 'Documento de trabajo',
      },
      where: { en: 'University College London', es: 'University College London' },
      when: '2026',
    },
    blocks: [
      {
        id: 'osm-1',
        type: 'text',
        position: 1,
        props: {
          text: {
            en: 'A lot of urban studies use OpenStreetMap to measure whether a neighbourhood is changing or whether new bars and cafés are opening fast. I had a pretty basic doubt: when a restaurant shows up on the map for the first time, did it actually just open, or did someone just walk past it and finally add it?',
            es: 'Muchos estudios urbanos usan OpenStreetMap para medir si un barrio está cambiando o si están abriendo muchos bares y cafeterías nuevos. A mí me entró una duda muy sencilla: cuando un restaurante aparece por primera vez en el mapa, ¿acaba de abrir de verdad o simplemente alguien pasó por la puerta ese día y se acordó de apuntarlo?',
          },
        },
      },
      {
        id: 'osm-2',
        type: 'text',
        position: 2,
        props: {
          text: {
            en: 'I compared thousands of food and drink spots newly added to OpenStreetMap across three European cities against earlier municipal street surveys. A large share were already sitting there years earlier, and checking official business records confirmed that many had been open long before anyone ever mapped them. A new entry on the map dates an edit, not an opening.',
            es: 'Crucé miles de locales recién añadidos a OpenStreetMap en tres ciudades europeas con los censos municipales de años anteriores. Una parte importante ya estaba ahí mucho antes, y mirando registros oficiales de empresas se ve que bastantes llevaban años abiertos antes de que nadie los pusiera en el mapa. Vamos, que un alta en el mapa fecha una edición, no una inauguración.',
          },
        },
      },
      {
        id: 'osm-3',
        type: 'text',
        position: 3,
        props: {
          text: {
            en: 'Working paper under review. Once it is out, I will share the paper and code openly.',
            es: 'Trabajo en revisión. En cuanto salga publicado compartiré el artículo y el código en abierto.',
          },
        },
      },
    ],
  },
  {
    id: 'supplemental-property-records-valuation',
    slug: 'property-records-valuation',
    status: 'published',
    title: {
      en: 'When property records disagree on floor area',
      es: 'Cuando los registros inmobiliarios no coinciden en los metros',
    },
    summary: {
      en: 'Audits hundreds of thousands of home sales across several cities to see how floor-area discrepancies and multi-row deeds distort house-price predictions and neighbourhood rankings.',
      es: 'Revisa cientos de miles de compraventas en varias ciudades para ver cuánto distorsionan los errores de metros cuadrados y las ventas partidas en varias filas la valoración de viviendas y los rankings de barrios.',
    },
    metadata: {
      group: 'research',
      order: -15,
      kicker: {
        en: 'Working paper',
        es: 'Documento de trabajo',
      },
      where: { en: 'University College London', es: 'University College London' },
      when: '2026',
    },
    blocks: [
      {
        id: 'pra-1',
        type: 'text',
        position: 1,
        props: {
          text: {
            en: 'Whenever someone builds an automated house-price model or publishes a ranking of the neighbourhoods where prices per square metre grew fastest, we tend to assume the official property registers underneath are clean. In reality they are messy: the same home can show a different floor area from one energy certificate to the next, and a flat sold with a garage can end up split across two rows.',
            es: 'Cuando alguien entrena un modelo para valorar pisos o saca un ranking de los barrios donde más ha subido el precio por metro cuadrado, solemos dar por hecho que los registros oficiales están limpios. En la práctica hay bastante ruido: una misma vivienda puede aparecer con distintos metros cuadrados entre un certificado energético y otro, y un piso vendido con garaje puede acabar partido en dos filas.',
          },
        },
      },
      {
        id: 'pra-2',
        type: 'text',
        position: 2,
        props: {
          text: {
            en: 'I audited hundreds of thousands of real sales across European and US property registers to see how much those quirks actually move the numbers. Plugging in an older energy certificate’s floor area instead of the latest one noticeably increases resale valuation error on homes whose recorded size changed, and sampling uncertainty leaves neighbourhood price-growth rankings much less settled than headline tables make them look.',
            es: 'Revisé cientos de miles de compraventas reales en registros europeos y estadounidenses para ver cuánto mueven de verdad esos detalles los resultados. Usar la superficie de un certificado energético antiguo en vez del más reciente aumenta de forma clara el error al predecir el precio de reventa en las viviendas cuya superficie cambió, y la incertidumbre muestral deja los rankings de revalorización por barrios bastante más abiertos de lo que parecen decir las tablas.',
          },
        },
      },
      {
        id: 'pra-3',
        type: 'text',
        position: 3,
        props: {
          text: {
            en: 'Working paper. I will share the manuscript and replication code once it is out.',
            es: 'Working paper. Compartiré el artículo y el código en cuanto salga en abierto.',
          },
        },
      },
    ],
  },
  {
    id: 'supplemental-segregation-shortlists',
    slug: 'segregation-shortlists',
    status: 'published',
    title: {
      en: 'Same city, different segregation shortlists',
      es: 'La misma ciudad, listas de segregación distintas',
    },
    summary: {
      en: 'Tests whether different reasonable ways of measuring income segregation from mobility data end up flagging the same priority neighbourhoods.',
      es: 'Comprueba si distintas formas razonables de medir la segregación por renta con datos de movilidad señalan los mismos barrios prioritarios.',
    },
    metadata: {
      group: 'research',
      order: -14,
      kicker: {
        en: 'Working paper',
        es: 'Documento de trabajo',
      },
      where: { en: 'University College London', es: 'University College London' },
      when: '2026',
    },
    blocks: [
      {
        id: 'ump-1',
        type: 'text',
        position: 1,
        props: {
          text: {
            en: 'Mobile-phone data are now widely used to map which neighbourhoods mix people of different incomes and which ones stay isolated. If a city council uses one of those maps to decide where to act first, it is worth checking whether the priority list still looks the same when you change a couple of reasonable calculation choices.',
            es: 'Cada vez se usan más los datos de teléfonos móviles para saber qué barrios mezclan rentas distintas durante el día y cuáles se quedan aislados. Si un ayuntamiento usa uno de esos mapas para decidir dónde invertir primero, conviene comprobar si la lista de barrios prioritarios aguanta cuando cambias un par de decisiones razonables de cálculo.',
          },
        },
      },
      {
        id: 'ump-2',
        type: 'text',
        position: 2,
        props: {
          text: {
            en: 'I ran this test on mobility datasets across several European cities. Simply excluding trips within the same neighbourhood and adjusting for what distance and trip volume already predict swaps out roughly two thirds of the neighbourhoods on the priority shortlist. What ends up highlighted on the map depends heavily on how you choose to measure it, not only on the city itself.',
            es: 'Hice la prueba con datos de movilidad en varias ciudades europeas. Basta con quitar los viajes dentro del propio barrio y descontar lo que ya explican la distancia y el tamaño de cada zona para que cambien alrededor de dos tercios de los barrios de la lista prioritaria. Lo que acaba saliendo en el mapa depende muchísimo de cómo midas, no solo de la ciudad.',
          },
        },
      },
      {
        id: 'ump-3',
        type: 'text',
        position: 3,
        props: {
          text: {
            en: 'Working paper under review. I will publish the paper and code once it is out.',
            es: 'Trabajo en revisión. Publicaré el artículo y el código en cuanto salga.',
          },
        },
      },
    ],
  },
  {
    id: 'supplemental-bedroom-night-heat-targeting',
    slug: 'bedroom-night-heat-targeting',
    status: 'published',
    title: {
      en: 'Nocturnal bedroom heat: what living-room sensors miss and what two nights of measurement predict',
      es: 'Nocturnal bedroom heat: what living-room sensors miss and what two nights of measurement predict',
    },
    summary: {
      en: 'Compares 148,842 summer night readings in 327 homes to show that living-room sensors often miss overheated bedrooms and change which homes get prioritised.',
      es: 'Compara 148.842 mediciones de noches de verano en 327 casas para mostrar que medir el calor en el salón pasa por alto dormitorios muy calientes y cambia qué viviendas se priorizan.',
    },
    metadata: {
      group: 'research',
      order: -13,
      kicker: {
        en: 'Submitted to Building and Environment',
        es: 'Enviado a Building and Environment',
      },
      where: { en: 'University College London', es: 'University College London' },
      when: '2026',
    },
    blocks: [
      {
        id: 'bnh-1',
        type: 'text',
        position: 1,
        props: {
          text: {
            en: 'Many studies on indoor summer heat place a single temperature sensor in the living room. Yet the place where heat actually ruins sleep, and carries the biggest health risk, is the bedroom at night.',
            es: 'Muchos estudios sobre el calor en verano dentro de las casas ponen un solo sensor de temperatura en el salón. Pero donde el calor de verdad no te deja dormir, y más riesgo tiene para la salud, es en el dormitorio por la noche.',
          },
        },
      },
      {
        id: 'bnh-2',
        type: 'text',
        position: 2,
        props: {
          text: {
            en: 'I compared nearly 150,000 paired summer-night readings across 327 homes from seven studies. In over a third of the hours when a bedroom rose above 26 °C, the living room stayed at or below it. If a housing team screens homes over two nights to decide which ones to visit first for shading or ventilation, moving the sensor from the living room to the bedroom replaces almost four in ten homes on the shortlist.',
            es: 'Comparé casi 150.000 pares de mediciones nocturnas en 327 viviendas de siete estudios distintos. En más de un tercio de las horas en que el dormitorio pasaba de 26 °C, el salón seguía por debajo. Si un equipo municipal decide qué casas visitar primero tras medir dos noches para mejorar ventilación o sombra, cambiar el sensor del salón al dormitorio reemplaza a casi cuatro de cada diez viviendas elegidas.',
          },
        },
      },
      {
        id: 'bnh-3',
        type: 'text',
        position: 3,
        props: {
          text: {
            en: 'Submitted to Building and Environment. I will release the manuscript and code once review progresses.',
            es: 'Está enviado a Building and Environment. Subiré el artículo y el código cuando avance la revisión.',
          },
        },
      },
    ],
  },
  {
    id: 'supplemental-rocket-launch-detours',
    slug: 'rocket-launch-detours',
    status: 'published',
    title: {
      en: 'Rocket launches and airline detours',
      es: 'Lanzamientos de cohetes y rodeos de aviones',
    },
    summary: {
      en: 'Measures how much further commercial flights fly around airspace closures during rocket launches, and checks whether official route notices catch the biggest detours.',
      es: 'Mide cuánto de más vuelan los aviones comerciales cuando un lanzamiento espacial cierra el espacio aéreo y si los avisos oficiales captan los mayores rodeos.',
    },
    metadata: {
      group: 'research',
      order: -12,
      kicker: {
        en: 'Working paper',
        es: 'Documento de trabajo',
      },
      where: { en: 'University College London', es: 'University College London' },
      when: '2026',
    },
    blocks: [
      {
        id: 'sla-1',
        type: 'text',
        position: 1,
        props: {
          text: {
            en: 'Rocket launches are getting more frequent every year, and each launch closes an offshore corridor right where commercial flights approach busy airports. I wanted to measure how much further planes actually fly on launch days, and whether official route notices flag the flights hit hardest.',
            es: 'Cada vez se lanzan más cohetes cada año, y cada lanzamiento obliga a cerrar un corredor aéreo justo por donde entran vuelos comerciales hacia aeropuertos muy transitados. Quería medir cuántos kilómetros de más hacen los aviones de verdad esos días y si los avisos oficiales de ruta bastan para identificar los vuelos más afectados.',
          },
        },
      },
      {
        id: 'sla-2',
        type: 'text',
        position: 2,
        props: {
          text: {
            en: 'Across more than a hundred missions in recent years, I compared each launch date against the backup date reserved for the exact same mission. Incoming flights cover noticeably longer routes on launch days, with detours growing sharply as launch cadence picked up, hitting some nearby airports much harder than others, and with several of the longest detours overlapping with weather advisories.',
            es: 'En más de un centenar de misiones de los últimos años comparé el día del lanzamiento contra la fecha alternativa reservada para esa misma misión. Los vuelos de llegada recorren rutas bastante más largas el día del lanzamiento, con rodeos que han crecido con fuerza al acelerarse el ritmo de lanzamientos, afectando mucho más a unos aeropuertos que a otros y mezclándose en varios casos extremos con avisos meteorológicos.',
          },
        },
      },
      {
        id: 'sla-3',
        type: 'text',
        position: 3,
        props: {
          text: {
            en: 'Working paper under review. I will share the paper and derived data once it is out.',
            es: 'Trabajo en revisión. Compartiré el artículo y los datos en cuanto salga.',
          },
        },
      },
    ],
  },
  {
    id: 'supplemental-equal-weight-spatial-compression',
    slug: 'equal-weight-spatial-compression',
    status: 'published',
    title: {
      en: 'Equal-weight spatial compression with prescribed inclusion probabilities',
      es: 'Equal-weight spatial compression with prescribed inclusion probabilities',
    },
    summary: {
      en: 'Designs a spatial sampling rule that picks a small subset of locations on a map so their plain average closely matches the full weighted map, without peeking at the values first.',
      es: 'Diseña un método de muestreo espacial que elige pocos puntos en un mapa para que su media simple aproxime muy bien todo el mapa ponderado, sin mirar antes los datos.',
    },
    metadata: {
      group: 'research',
      order: -11,
      kicker: {
        en: 'Submitted to Foundations of Computational Mathematics',
        es: 'Enviado a Foundations of Computational Mathematics',
      },
      where: { en: 'University College London', es: 'University College London' },
      when: '2026',
    },
    blocks: [
      {
        id: 'ewc-1',
        type: 'text',
        position: 1,
        props: {
          text: {
            en: 'Suppose you have thousands of sites spread across a map, each with its own weight, and you can only afford to sample a small subset before seeing any measurements. Pick them carelessly and the simple average of your sample drifts away from the true weighted map.',
            es: 'Imagina que tienes miles de puntos repartidos por un mapa, cada uno con su peso, y solo puedes medir unos pocos antes de saber qué valor habrá en cada sitio. Si los eliges al azar sin cuidado, la media simple de la muestra suele salir desviada respecto al mapa completo.',
          },
        },
      },
      {
        id: 'ewc-2',
        type: 'text',
        position: 2,
        props: {
          text: {
            en: 'In this paper I design a sequential spatial sampling rule that honours the exact inclusion probability of every point while cancelling local errors cell by cell, so the plain average of a small sample reaches optimal accuracy on smooth spatial fields. I also test the fast practical implementation on real geographic frames to show where the theoretical guarantee holds up and where it breaks.',
            es: 'En este trabajo diseño un método secuencial de muestreo espacial que respeta la probabilidad exacta de cada punto y va compensando el error zona a zona, de forma que la media simple de unos pocos puntos alcanza la mejor precisión teórica posible sobre superficies suaves. También pruebo la implementación rápida en mapas reales para mostrar dónde aguanta la garantía teórica y dónde deja de cumplirse.',
          },
        },
      },
      {
        id: 'ewc-3',
        type: 'text',
        position: 3,
        props: {
          text: {
            en: 'Submitted to Foundations of Computational Mathematics.',
            es: 'Está enviado a Foundations of Computational Mathematics.',
          },
        },
      },
    ],
  },
  {
    id: 'supplemental-roots-or-beaches',
    slug: 'roots-or-beaches',
    status: 'published',
    title: {
      en: 'Roots or beaches? Historical internal migration and holiday mobility in Spain',
      es: 'Roots or beaches? Historical internal migration and holiday mobility in Spain',
    },
    summary: {
      en: 'Tests historic migration as a predictor of holiday flows using mobile-phone mobility data.',
      es: 'Evalúa la migración interna histórica como predictor de los flujos vacacionales en España a partir de datos de movilidad telefónica.',
    },
    metadata: {
      group: 'research',
      order: -10,
      noDossier: true,
      kicker: { en: 'Manuscript in preparation', es: 'Manuscrito en preparación' },
      where: { en: 'University College London', es: 'University College London' },
      when: '2026',
    },
    blocks: [
      {
        id: 'rb-1',
        type: 'links',
        position: 1,
        props: {
          items: [
            [{ en: 'Code', es: 'Código' }, 'https://github.com/aleetreny/spain-holiday-roots'],
          ],
        },
      },
    ],
  },
  {
    id: 'supplemental-wreck-atlas',
    slug: 'wreck-atlas',
    status: 'published',
    title: { en: 'Wreck Atlas', es: 'Wreck Atlas' },
    summary: {
      en: '76,370 shipwrecks on a nautical chart, their last voyages, and the seabed where they ended up.',
      es: '76.370 naufragios sobre una carta náutica, sus últimos viajes y el fondo marino donde acabaron.',
    },
    metadata: {
      group: 'repos',
      order: -2.5,
      kicker: { en: 'Projects', es: 'Proyectos' },
      where: { en: 'Cartography', es: 'Cartografía' },
      when: '2026',
    },
    blocks: [
      {
        id: 'wa-1',
        type: 'text',
        position: 1,
        props: {
          text: {
            en: 'After the lighthouses, the next logical step was pretty obvious: the ships that never saw them. So I pulled together 44 historical databases and archives, ending up with 187,231 records and 76,370 shipwrecks placed on a world nautical chart.',
            es: 'Después de los faros tenía bastante claro cuál era el siguiente paso lógico: los barcos que no llegaron a verlos. Así que me puse a juntar 44 bases de datos y archivos históricos distintos hasta reunir 187.231 registros y situar 76.370 naufragios sobre una carta náutica del mundo.',
          },
        },
      },
      {
        id: 'wa-2',
        type: 'text',
        position: 2,
        props: {
          text: {
            en: 'Click on a ship and you can read its story, see which port it left and where it was headed before going down (nearly 10,000 reconstructed voyages), and even inspect the measured seabed relief around the wreck. Zoom in close enough and the little ship silhouettes show up by vessel type.',
            es: 'Si haces clic en un barco puedes leer su historia, ver de qué puerto salió y adónde iba antes de hundirse (hay casi 10.000 viajes reconstruidos) e incluso mirar el relieve medido del fondo marino alrededor del pecio. Si haces zoom de cerca aparecen hasta los barquitos dibujados según su tipo.',
          },
        },
      },
      {
        id: 'wa-3',
        type: 'text',
        position: 3,
        props: {
          text: {
            en: 'Just like with the lighthouses, I’ve put the cleaned dataset up on Zenodo (GlobalWrecks Core 1.0.0) in case you fancy playing around with it. I take no responsibility for any treasure hunting either.',
            es: 'Como en el de los faros, os dejo también el dataset limpio en Zenodo (GlobalWrecks Core 1.0.0) por si queréis trastear con los datos. Para buscar tesoros tampoco me hago responsable.',
          },
        },
      },
      {
        id: 'wa-4',
        type: 'links',
        position: 4,
        props: {
          items: [
            [{ en: 'Web', es: 'Web' }, 'https://aleetreny.github.io/wreck-atlas/'],
            [{ en: 'GitHub', es: 'GitHub' }, 'https://github.com/aleetreny/wreck-atlas'],
            [{ en: 'Zenodo', es: 'Zenodo' }, 'https://doi.org/10.5281/zenodo.25254271'],
          ],
        },
      },
    ],
  },
  {
    id: 'supplemental-mapping-science-web',
    slug: 'mapping-science-web',
    status: 'published',
    title: { en: 'Mapping Science', es: 'Mapping Science' },
    summary: {
      en: 'Interactive atlas to explore the UMAP and t-SNE embedding clouds of 241 scientific subfields from 2.34 million papers.',
      es: 'Atlas interactivo para pasearse por las nubes de embeddings (UMAP y t-SNE) de 241 subcampos científicos a partir de 2,34 millones de artículos.',
    },
    metadata: {
      group: 'repos',
      order: 2,
      noDossier: true,
      kicker: { en: 'Projects', es: 'Proyectos' },
      where: { en: 'Scientometrics', es: 'Cienciometría' },
      when: '2026',
    },
    blocks: [
      {
        id: 'msw-1',
        type: 'links',
        position: 1,
        props: {
          items: [
            [{ en: 'Web', es: 'Web' }, 'https://aleetreny.github.io/Mapping-Science/'],
            [{ en: 'GitHub', es: 'GitHub' }, 'https://github.com/aleetreny/Mapping-Science'],
          ],
        },
      },
    ],
  },
  {
    id: 'supplemental-santander-cycles-network',
    slug: 'santander-cycles-network',
    status: 'published',
    title: {
      en: 'London, as the bikes see it',
      es: 'London, as the bikes see it',
    },
    summary: {
      en: 'Interactive complex-network study of 857,151 London Santander Cycles journeys: backbones, gravity models, communities, relocations, and flow space.',
      es: 'Ensayo interactivo de redes complejas sobre 857.151 trayectos de Santander Cycles en Londres: backbone, modelos gravitacionales, comunidades, rebalanceos y espacio de flujos.',
    },
    metadata: {
      group: 'repos',
      order: -2.75,
      noDossier: true,
      kicker: { en: 'Projects', es: 'Proyectos' },
      where: { en: 'Complex Networks', es: 'Redes complejas' },
      when: '2026',
    },
    blocks: [
      {
        id: 'scn-1',
        type: 'links',
        position: 1,
        props: {
          items: [
            [{ en: 'Web', es: 'Web' }, 'https://aleetreny.github.io/santander-cycles-network/'],
            [{ en: 'GitHub', es: 'GitHub' }, 'https://github.com/aleetreny/santander-cycles-network'],
          ],
        },
      },
    ],
  },
  {
    id: 'supplemental-algosoup-hackathon',
    slug: 'algosoup-hackathon',
    status: 'published',
    title: {
      en: 'AlgoSoup Hackathon',
      es: 'AlgoSoup Hackathon',
    },
    summary: '',
    metadata: {
      group: 'hack',
      order: -7,
      kicker: { en: 'Competition', es: 'Competiciones' },
      where: { en: 'London', es: 'London' },
      when: { en: '2026', es: '2026' },
    },
    blocks: [
      {
        id: 'as-1',
        type: 'text',
        position: 0,
        props: {
          text: {
            en: 'First place out of 30+ teams at the AlgoSoup Hackathon in London, run by a startup of super professional, genuinely nice people.',
            es: 'Primer puesto entre más de 30 equipos en el AlgoSoup Hackathon de Londres, una startup de chavales súper profesionales y simpáticos.',
          },
        },
      },
      {
        id: 'as-2',
        type: 'text',
        position: 1,
        props: {
          text: {
            en: 'We took Marx — the real-time debate analysis tool we first prototyped at the Mistral hackathon — and built a much stronger version of the product. We’ve been putting serious work into it since and expect to present it properly soon.',
            es: 'Llevamos una versión mejorada de Marx, el producto de análisis de debates en tiempo real que empezamos en el hackathon de Mistral. Llevamos tiempo metiéndole bastante trabajo y esperamos poder presentarlo pronto.',
          },
          textLinks: {
            en: [{ start: 73, end: 94, href: 'article:le-chonk-mistral-vibe-hackathon' }],
            es: [{ start: 106, end: 129, href: 'article:le-chonk-mistral-vibe-hackathon' }],
          },
        },
      },
    ],
  },
];

/** Official institution logos for the /logos/ comparison variant. */
const INSTITUTION_LOGOS = {
  siemens: 'jb/logos/siemens.webp',
  accenture: 'jb/logos/accenture.svg',
  tropical: 'jb/logos/tropical.webp',
  ey: 'jb/logos/ey.svg',
  ucl: 'jb/logos/ucl.svg',
  uc3m: 'jb/logos/uc3m.svg',
  uma: 'jb/logos/uma.webp',
};

/** Official Jon Barron highlight flags: selected core research papers only. */
const HIGHLIGHTED_SLUGS = new Set([
  'osm-map-vs-street',
  'property-records-valuation',
  'segregation-shortlists',
  'roots-or-beaches',
  'investigacion-trampas',
  'investigacion-provincias',
  'investigacion-articulo',
]);

/** Mirrors LABELS in src/hoja/content/model.ts so casing and language match across sites. */
const LABELS = {
  es: {
    Obsessions: 'Obsesiones',
    Projects: 'Proyectos',
    Competitions: 'Competiciones',
    HACKATHON: 'Hackathon',
    HackatHon: 'Hackathon',
    'CÓDIGO': 'Código',
    Paper: 'Artículo',
    'Workshop Paper': 'Artículo de workshop',
    'Part-Time': 'Media jornada',
    'Full-time': 'Jornada completa',
    London: 'Londres',
    'COMPUTER VISION': 'Visión artificial',
    'Last day': 'Último día',
  },
  en: {
    HACKATHON: 'Hackathon',
    HackatHon: 'Hackathon',
    CODE: 'Code',
    'Part-Time': 'Part-time',
    'COMPUTER VISION': 'Computer vision',
    mosqueteros: 'musketeers',
  },
};

/** Official Jon Barron Miscellanea pastel palette (matching jonbarron.info). */
const MISC_COLORS = {
  hack: '#fcb97d',
  lab: '#c6d8ff',
  ventures: '#edd892',
  vol: '#aaba9e',
  mobility: '#d5c6e0',
  langs: '#f2d5c4',
  extra: '#e5e5df',
};

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isLanguageMap(value) {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  return keys.length > 0 && keys.every((k) => /^[a-z]{2}(-[a-zA-Z0-9]{2,8})?$/.test(k) && typeof value[k] === 'string');
}

function tx(value, lang) {
  if (typeof value === 'string') return value;
  if (!isRecord(value)) return '';
  if (typeof value[lang] === 'string' && value[lang].trim()) return value[lang];
  if (typeof value.es === 'string' && value.es.trim()) return value.es;
  for (const candidate of Object.values(value)) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate;
  }
  return '';
}

function localeOf(value, lang) {
  if (typeof value === 'string') return 'es';
  if (!isRecord(value)) return lang;
  for (const code of [lang, 'es', ...Object.keys(value)]) {
    if (typeof value[code] === 'string' && value[code].trim()) return code;
  }
  return lang;
}

function hydrateEntry(row) {
  const sidecar = isRecord(row.metadata?.i18n) ? row.metadata.i18n : {};
  if (Object.keys(sidecar).length === 0) return row;
  const metadata = { ...row.metadata };
  delete metadata.i18n;
  const out = { ...row, metadata };
  for (const field of ['title', 'summary']) {
    const map = sidecar[field];
    if (isLanguageMap(map) && Object.values(map).some((t) => t.trim())) {
      out[field] = map;
    }
  }
  return out;
}

function cleanLabel(text, lang) {
  const trimmed = String(text ?? '').trim();
  return LABELS[lang]?.[trimmed] ?? trimmed;
}

function cleanMonths(text) {
  return String(text ?? '').replace(/\bMayo\b/g, 'May').trim();
}

function esc(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normaliseExternalHref(value) {
  const typed = String(value ?? '').trim();
  if (!typed || /\s/.test(typed)) return null;
  if (/^mailto:/i.test(typed)) return typed;
  const candidate = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`;
  try {
    const url = new URL(candidate);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname ? url.href : null;
  } catch {
    return null;
  }
}

function articleSlug(href) {
  if (typeof href !== 'string' || !href.startsWith('article:')) return null;
  const slug = href.slice('article:'.length);
  return /^[a-z0-9][a-z0-9-]*$/.test(slug) ? slug : null;
}

function normaliseTextLinks(value, textLength) {
  if (!Array.isArray(value)) return [];
  const candidates = value
    .filter((item) => isRecord(item)
      && Number.isInteger(item.start)
      && Number.isInteger(item.end)
      && typeof item.href === 'string'
      && item.start >= 0
      && item.end <= textLength
      && item.start < item.end
      && (articleSlug(item.href) !== null || normaliseExternalHref(item.href) !== null))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const out = [];
  for (const item of candidates) {
    if ((out.at(-1)?.end ?? 0) > item.start) continue;
    out.push(item);
  }
  return out;
}

function linksForLanguage(value, language, textLength) {
  if (Array.isArray(value)) return normaliseTextLinks(value, textLength);
  if (!isRecord(value)) return [];
  return normaliseTextLinks(value[language], textLength);
}

function linksForLanguageAt(value, language, index, textLength) {
  if (!isRecord(value) || !Array.isArray(value[language])) return [];
  return normaliseTextLinks(value[language][index], textLength);
}

function parseCompetitionResults() {
  const src = readFileSync(SECTION_DATA_PATH, 'utf8');
  const results = {};
  const re = /'([^']+)':\s*\{\s*label:\s*bi\('([^']+)',\s*'([^']+)'\),\s*rank:\s*([^}\s]+)\s*\}/g;
  for (const match of src.matchAll(re)) {
    const [, slug, es, en, rawRank] = match;
    const rank = rawRank.replace(/^'|'$/g, '');
    results[slug] = { label: { es, en }, rank: /^\d+$/.test(rank) ? Number(rank) : rank };
  }
  return results;
}

function parseAwards() {
  const src = readFileSync(AWARDS_PATH, 'utf8');
  const awards = {};
  const blockRe = /'([^']+)':\s*\{[\s\S]*?year:\s*'([^']+)'[\s\S]*?programme:\s*bi\('([^']+)',\s*'([^']+)'\)[\s\S]*?line:\s*bi\(\s*'([^']+)',\s*'([^']+)',?\s*\)/g;
  for (const match of src.matchAll(blockRe)) {
    const [, id, year, progEs, progEn, lineEs, lineEn] = match;
    awards[id] = {
      year,
      programme: { es: progEs, en: progEn },
      line: { es: lineEs, en: lineEn },
    };
  }
  return awards;
}

function parsePosterLede() {
  const src = readFileSync(LANDSCAPE_PATH, 'utf8');
  const match = /lede:\s*bi\(\s*'([^']+)',\s*'([^']+)',?\s*\)/.exec(src);
  return match ? { es: match[1], en: match[2] } : { es: '', en: '' };
}

function parseCitiesData() {
  const src = readFileSync(CITIES_PATH, 'utf8');

  const countryNames = {};
  const cnMatch = /COUNTRY_NAMES[\s\S]*?=\s*\{([\s\S]*?)\};/.exec(src);
  if (cnMatch) {
    for (const m of cnMatch[1].matchAll(/([A-Z]{2}):\s*\{\s*es:\s*'([^']+)',\s*en:\s*'([^']+)'\s*\}/g)) {
      countryNames[m[1]] = { es: m[2], en: m[3] };
    }
  }

  const tiers = [];
  const tiersMatch = /TIERS[\s\S]*?=\s*\[([\s\S]*?)\];/.exec(src);
  if (tiersMatch) {
    const tierRe = /\{\s*tier:\s*'([^']+)',\s*label:\s*\{\s*es:\s*'([^']+)',\s*en:\s*'([^']+)'\s*\},\s*codes:\s*\[([^\]]+)\]\s*\}/g;
    for (const m of tiersMatch[1].matchAll(tierRe)) {
      const codes = [...m[4].matchAll(/'([A-Z]{2})'/g)].map((x) => x[1]);
      tiers.push({ tier: m[1], label: { es: m[2], en: m[3] }, codes });
    }
  }

  const cities = [];
  const cityRe = /c\('([^']+)',\s*'([A-Z]{2})',\s*[^,]+,\s*[^,]+,\s*(local|stamp)\('([^']+)'\)(?:,\s*'([^']+)')?\)/g;
  for (const m of src.matchAll(cityRe)) {
    cities.push({
      es: m[1],
      en: m[5] ?? m[1],
      code: m[2],
      photoKind: m[3],
      photoRef: m[4],
    });
  }

  return { countryNames, tiers, cities };
}

function writeHtml(relPath, html) {
  const fullPath = resolve(ROOT, relPath);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, html, 'utf8');
}

function renderAnchor(href, text, { dossierBase, publishedSlugs, blankExternal = true }) {
  const slug = articleSlug(href);
  if (slug) {
    if (!publishedSlugs.has(slug)) return esc(text);
    return `<a href="${esc(`${dossierBase}${slug}/`)}">${esc(text)}</a>`;
  }
  const external = normaliseExternalHref(href);
  if (!external) return esc(text);
  const attrs = blankExternal && !external.startsWith('mailto:')
    ? ' target="_blank" rel="noopener noreferrer"'
    : '';
  return `<a href="${esc(external)}"${attrs}>${esc(text)}</a>`;
}

function renderInlineText(text, links, ctx) {
  if (!links.length) return esc(text);
  let html = '';
  let cursor = 0;
  for (const link of links) {
    html += esc(text.slice(cursor, link.start));
    html += renderAnchor(link.href, text.slice(link.start, link.end), ctx);
    cursor = link.end;
  }
  html += esc(text.slice(cursor));
  return html;
}

function extractEntryLinks(entry, lang) {
  const seenUrls = new Set();
  const links = [];
  const blocks = [...(entry.blocks ?? [])].sort((a, b) => a.position - b.position);
  for (const block of blocks) {
    if (block.type !== 'links' || !Array.isArray(block.props?.items)) continue;
    for (const item of block.props.items) {
      if (!Array.isArray(item) || typeof item[1] !== 'string') continue;
      const href = item[1].trim();
      if (!href || seenUrls.has(href)) continue;
      seenUrls.add(href);
      const rawLabel = tx(item[0], lang).trim();
      const label = rawLabel === 'Github' ? 'GitHub' : rawLabel;
      links.push({ label, href });
    }
  }
  return links;
}

/** Display title overrides for entries whose preferred public title differs from entries.json. */
const TITLE_OVERRIDES = {
  vexillology: { en: 'Flags of the World', es: 'Flags of the World' },
};

function canonicalTitleOf(entry, lang) {
  const override = TITLE_OVERRIDES[entry.slug] ?? RESEARCH_CANONICAL[entry.slug]?.title;
  if (override) return tx(override, lang).trim();
  return tx(entry.title, lang).trim();
}

function firstImageOf(entry, images, projectDashboards, preferDashboard = false) {
  const dash = projectDashboards?.[entry.slug];
  if (preferDashboard && (dash?.small || dash?.large)) {
    return {
      small: dash.small ?? dash.large,
      large: dash.large ?? dash.small,
      w: dash.w,
      h: dash.h,
      alt: '',
    };
  }
  const blocks = [...(entry.blocks ?? [])].sort((a, b) => a.position - b.position);
  for (const block of blocks) {
    if (block.type !== 'image') continue;
    const url = block.props?.url;
    if (typeof url !== 'string' || !url) continue;
    const meta = images[url];
    if (meta?.small || meta?.large) {
      return {
        small: meta.small ?? meta.large,
        large: meta.large ?? meta.small,
        w: meta.w,
        h: meta.h,
        alt: tx(block.props?.alt, 'en') || tx(block.props?.caption, 'en') || '',
      };
    }
  }
  if (dash?.small || dash?.large) {
    return {
      small: dash.small ?? dash.large,
      large: dash.large ?? dash.small,
      w: dash.w,
      h: dash.h,
      alt: '',
    };
  }
  return null;
}

function extractArxivId(links) {
  for (const { href } of links) {
    const match = /arxiv\.org\/abs\/([0-9]{4}\.[0-9]{4,5})/i.exec(href);
    if (match) return `arXiv:${match[1]}`;
  }
  return null;
}

function renderLinksBar(items) {
  return items.join(' &nbsp;/&nbsp;\n');
}

function renderLangSwitch(lang, altLangHref) {
  if (lang === 'es') {
    return `<div class="lang-switch"><a href="${esc(altLangHref)}" lang="en" hreflang="en">EN</a><span class="lang-sep">/</span><span class="lang-active" aria-current="page">ES</span></div>`;
  }
  return `<div class="lang-switch"><span class="lang-active" aria-current="page">EN</span><span class="lang-sep">/</span><a href="${esc(altLangHref)}" lang="es" hreflang="es">ES</a></div>`;
}

function renderThumbMedia({
  entry,
  lang,
  rootPrefix,
  primaryHref,
  primaryExternal = false,
  images,
  projectDashboards,
  preferDashboard,
  useInstitutionLogo,
  tagPrimary,
  tagSecondary,
}) {
  const title = canonicalTitleOf(entry, lang);
  const extAttrs = primaryExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
  if (useInstitutionLogo) {
    const logoRel = INSTITUTION_LOGOS[entry.slug];
    if (logoRel && existsSync(resolve(PUBLIC_DIR, logoRel))) {
      return `<a href="${esc(primaryHref)}"${extAttrs} class="thumb-logo"><img src="${esc(`${rootPrefix}${logoRel}`)}" alt="${esc(title)}" loading="lazy" decoding="async"></a>`;
    }
  }
  const img = firstImageOf(entry, images, projectDashboards, preferDashboard);
  if (img) {
    const isTall = img.w && img.h ? img.h / img.w > 0.85 : false;
    const cls = isTall ? 'thumb-img thumb-crop' : 'thumb-img';
    const srcSmall = `${rootPrefix}${img.small}`;
    const srcLarge = `${rootPrefix}${img.large}`;
    const srcset = img.small !== img.large ? ` srcset="${esc(srcSmall)} 640w, ${esc(srcLarge)} 1280w" sizes="160px"` : '';
    return `<a href="${esc(primaryHref)}"${extAttrs}><img class="${cls}" src="${esc(srcSmall)}"${srcset} alt="${esc(title)}" loading="lazy" decoding="async"></a>`;
  }
  return `<a href="${esc(primaryHref)}"${extAttrs} class="thumb-tag"><strong>${esc(tagPrimary)}</strong>${tagSecondary ? `<span>${esc(tagSecondary)}</span>` : ''}</a>`;
}

function renderPaperRow({
  entry,
  lang,
  rootPrefix,
  dossierBase,
  images,
  projectDashboards,
  preferDashboard = false,
  useInstitutionLogo = false,
  compact = false,
  hideDescription = false,
  publishedSlugs,
  highlighted = false,
  authorsText = '',
  summaryOverride = '',
  metaLine,
  tagPrimary,
  tagSecondary,
}) {
  const title = canonicalTitleOf(entry, lang);
  const summary = hideDescription ? '' : (summaryOverride || tx(entry.summary, lang).trim());
  const hasDossier = !entry.metadata?.noDossier;
  const dossierHref = `${dossierBase}${entry.slug}/`;
  const links = extractEntryLinks(entry, lang);
  const primaryExternalHref = !hasDossier
    ? (links.find(({ label }) => /^web$/i.test(label))?.href ?? links[0]?.href ?? '')
    : '';
  const primaryHref = hasDossier ? dossierHref : primaryExternalHref;
  const primaryExternal = !hasDossier && /^https?:\/\//i.test(primaryHref);

  const linkAnchors = [
    ...(hasDossier ? [`<a href="${esc(dossierHref)}">${lang === 'es' ? 'detalles' : 'details'}</a>`] : []),
    ...links.map(({ label, href }) => renderAnchor(href, label, { dossierBase, publishedSlugs })),
  ];

  const resolvedAuthors = (typeof entry.metadata?.authors === 'string' && entry.metadata.authors.trim())
    || authorsText;
  const authorLine = resolvedAuthors
    ? `        <span class="paper-authors">${esc(resolvedAuthors).replace('Alejandro Treny Ortega', '<strong>Alejandro Treny Ortega</strong>')}</span><br>\n`
    : '';
  const metaHtml = metaLine ? `        <em>${esc(metaLine)}</em><br>\n` : '';
  const descHtml = summary ? `        <p class="paper-desc">${esc(summary)}</p>\n` : '';
  const linksHtml = linkAnchors.length
    ? `          <span class="paper-links">\n            ${renderLinksBar(linkAnchors)}\n          </span>\n`
    : '';
  const titleHtml = primaryHref
    ? `<a href="${esc(primaryHref)}"${primaryExternal ? ' target="_blank" rel="noopener noreferrer"' : ''}><span class="papertitle">${esc(title)}</span></a>`
    : `<span class="papertitle">${esc(title)}</span>`;

  const classes = ['paper', compact ? 'compact' : '', highlighted ? 'highlighted' : ''].filter(Boolean).join(' ');
  const mediaHtml = compact
    ? ''
    : `        <div class="paper-media">
          ${renderThumbMedia({
            entry,
            lang,
            rootPrefix,
            primaryHref,
            primaryExternal,
            images,
            projectDashboards,
            preferDashboard,
            useInstitutionLogo,
            tagPrimary,
            tagSecondary,
          })}
        </div>\n`;

  return `      <article class="${classes}" id="${esc(entry.slug)}">
${mediaHtml}        <div class="paper-info">
          ${titleHtml}<br>
${authorLine}${metaHtml}${linksHtml}${descHtml}        </div>
      </article>`;
}

function renderDocument({ lang, title, description, rootPrefix, body }) {
  return `<!DOCTYPE HTML>
<html lang="${esc(lang)}">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <title>${esc(title)}</title>
  <meta name="author" content="Alejandro Treny Ortega">
  <meta name="description" content="${esc(description)}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" type="image/svg+xml" href="${esc(`${rootPrefix}hoja/folio.svg`)}">
  <link rel="stylesheet" type="text/css" href="${esc(`${rootPrefix}stylesheet.css`)}">
</head>
<body>
  <main class="page">
${body}
  </main>
</body>
</html>
`;
}

function renderHomepage({
  lang,
  rootPrefix,
  dossierBase,
  travelsHref,
  cvHref,
  langToggleHref,
  entriesByGroup,
  entriesBySlug,
  cardsById,
  groupsMeta,
  images,
  projectDashboards,
  publishedSlugs,
  competitions,
  awards,
}) {
  const isEs = lang === 'es';
  const contactCard = cardsById.get('contact');
  const contactLinks = Array.isArray(contactCard?.links) ? contactCard.links : [];
  const emailHref = contactLinks.find(([, href]) => typeof href === 'string' && href.startsWith('mailto:'))?.[1]
    ?? 'mailto:alejandrotreny100@gmail.com';
  const githubHref = contactLinks.find(([, href]) => typeof href === 'string' && href.includes('github.com'))?.[1]
    ?? 'https://github.com/aleetreny';
  const linkedinHref = contactLinks.find(([, href]) => typeof href === 'string' && href.includes('linkedin.com'))?.[1]
    ?? 'https://linkedin.com/in/aleetreny';

  const telefonicaUrl = SCHOLARSHIPS_CANONICAL['telefonica-scholarship'].url;
  const kareemaUrl = SCHOLARSHIPS_CANONICAL['kareema-scholarship'].url;

  const bioP1 = isEs
    ? `Soy estudiante del Máster en Ciencia de Datos y Machine Learning en <a href="${esc(`${dossierBase}ucl/`)}">UCL</a>, financiado por la <a href="${esc(telefonicaUrl)}" target="_blank" rel="noopener noreferrer">Fundación Telefónica</a> y la <a href="${esc(kareemaUrl)}" target="_blank" rel="noopener noreferrer">Fundación Kareema</a>. Antes de esto cursé un grado en Economía y un Máster en Estadística.`
    : `I’m an MSc student in Data Science &amp; Machine Learning at <a href="${esc(`${dossierBase}ucl/`)}">UCL</a>, supported by <a href="${esc(telefonicaUrl)}" target="_blank" rel="noopener noreferrer">Fundación Telefónica</a> and <a href="${esc(kareemaUrl)}" target="_blank" rel="noopener noreferrer">Fundación Kareema</a>. Before this, I completed a degree in Economics and an MSc in Statistics.`;

  const bioP2 = isEs
    ? `Mis intereses son el uso de datos, estadística y mapas para entender problemas reales de sociedad, territorio y ciencia: cómo nos movemos, cómo funcionan las ciudades o cómo evoluciona la propia investigación.`
    : `My interests centre on using data, statistics, and maps to understand real-world questions about society, places, and science: how people move, how cities work, and how research itself evolves.`;

  const bioLinksHtml = renderLinksBar([
    `<a href="${esc(emailHref)}">Email</a>`,
    `<a href="${esc(cvHref)}">CV</a>`,
    `<a href="${esc(githubHref)}" target="_blank" rel="noopener noreferrer">GitHub</a>`,
    `<a href="${esc(linkedinHref)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>`,
  ]);

  // 1. Research (text-only academic format with official arXiv / thesis titles & concise CV summaries)
  const researchEntries = entriesByGroup.get('research') ?? [];
  const researchIntroHtml = isEs
    ? 'Me interesan la ciencia social computacional, la ciencia de datos espaciales y el machine learning.'
    : 'I\'m interested in computational social science, spatial data science, and machine learning.';
  const researchRows = researchEntries.map((entry) => {
    const kicker = cleanLabel(tx(entry.metadata?.kicker, lang), lang);
    const where = cleanLabel(tx(entry.metadata?.where, lang), lang);
    const when = cleanMonths(tx(entry.metadata?.when, lang));
    const arxiv = extractArxivId(extractEntryLinks(entry, lang));
    const metaParts = [kicker, where, arxiv, when].filter(Boolean);
    const canonical = RESEARCH_CANONICAL[entry.slug];
    const authorsText = canonical?.authors ?? 'Alejandro Treny Ortega';
    const summaryOverride = canonical?.summary ? tx(canonical.summary, lang).trim() : '';
    return renderPaperRow({
      entry,
      lang,
      rootPrefix,
      dossierBase,
      images,
      projectDashboards,
      compact: true,
      publishedSlugs,
      highlighted: HIGHLIGHTED_SLUGS.has(entry.slug),
      authorsText,
      summaryOverride,
      metaLine: metaParts.join(' · '),
    });
  }).join('\n');

  // 2. Projects & Code (uniform 16:10 live dashboard captures)
  const repoEntries = (entriesByGroup.get('repos') ?? []).filter((entry) => !HIDDEN_REPOS.has(entry.slug));
  const repoIntro = tx(cardsById.get('repos')?.subtitle, lang).trim();
  const repoRows = repoEntries.map((entry) => {
    const where = cleanLabel(tx(entry.metadata?.where, lang), lang);
    const when = cleanMonths(tx(entry.metadata?.when, lang));
    return renderPaperRow({
      entry,
      lang,
      rootPrefix,
      dossierBase,
      images,
      projectDashboards,
      preferDashboard: true,
      publishedSlugs,
      highlighted: HIGHLIGHTED_SLUGS.has(entry.slug),
      metaLine: [where, when].filter(Boolean).join(' · '),
      tagPrimary: where || (isEs ? 'Proyecto' : 'Project'),
      tagSecondary: when,
    });
  }).join('\n');

  // 3. Experience (official company logos on homepage; personal photos preserved inside /d/<slug>/)
  const workEntries = entriesByGroup.get('work') ?? [];
  const workIntro = tx(cardsById.get('work')?.subtitle, lang).trim();
  const workRows = workEntries.map((entry) => {
    const kicker = cleanLabel(tx(entry.metadata?.kicker, lang), lang);
    const where = cleanLabel(tx(entry.metadata?.where, lang), lang);
    const when = cleanMonths(tx(entry.metadata?.when, lang));
    return renderPaperRow({
      entry,
      lang,
      rootPrefix,
      dossierBase,
      images,
      projectDashboards,
      useInstitutionLogo: true,
      publishedSlugs,
      metaLine: [kicker, where, when].filter(Boolean).join(' · '),
      tagPrimary: where || kicker,
      tagSecondary: when,
    });
  }).join('\n');

  // 4. Education (official university logos on homepage; title + meta only, personal photos preserved inside /d/<slug>/)
  const eduEntries = entriesByGroup.get('edu') ?? [];
  const eduIntro = isEs
    ? 'Aunque un poco rocambolesco, mi objetivo es especializarme en Machine Learning aplicado a las Ciencias Sociales. Quiero tener los fundamentos matemáticos y algorítmicos para abordar cuestiones de sociedad.'
    : 'A bit convoluted, but my aim is to specialise in Machine Learning applied to the Social Sciences. I want the mathematical and algorithmic foundations to tackle questions of society.';
  const eduRows = eduEntries.map((entry) => {
    const where = cleanLabel(tx(entry.metadata?.where, lang), lang);
    const when = cleanMonths(tx(entry.metadata?.when, lang));
    return renderPaperRow({
      entry,
      lang,
      rootPrefix,
      dossierBase,
      images,
      projectDashboards,
      useInstitutionLogo: true,
      hideDescription: true,
      publishedSlugs,
      metaLine: [where, when].filter(Boolean).join(' · '),
      tagPrimary: entry.slug.toUpperCase(),
      tagSecondary: [where, when].filter(Boolean).join(' · '),
    });
  }).join('\n');

  // 5. Scholarships (standardized official names & subtitles, no verbose descriptions)
  const scholarshipIds = ['telefonica-scholarship', 'kareema-scholarship'];
  const scholarshipRows = scholarshipIds.flatMap((id) => {
    const card = cardsById.get(id);
    if (!card) return [];
    const canonical = SCHOLARSHIPS_CANONICAL[id];
    const award = awards[id];
    const title = canonical ? tx(canonical.title, lang) : tx(card.title, lang).trim();
    const amount = canonical ? tx(canonical.amount, lang) : tx(card.barCaption, lang).trim();
    const subtitle = canonical
      ? tx(canonical.subtitle, lang)
      : [award ? tx(award.programme, lang) : tx(card.label, lang), award?.year ?? ''].filter(Boolean).join(' · ');
    const titleHtml = canonical?.url
      ? `<a href="${esc(canonical.url)}" target="_blank" rel="noopener noreferrer"><span class="papertitle">${esc(title)}</span></a>`
      : `<span class="papertitle">${esc(title)}</span>`;
    return [`      <article class="paper compact scholarship" id="${esc(id)}">
        <div class="paper-info">
          ${titleHtml}${amount ? `<span class="scholarship-amount"> &middot; ${esc(amount)}</span>` : ''}<br>
          <em>${esc(subtitle)}</em>
        </div>
      </article>`];
  }).join('\n');

  // 5. Miscellanea rows (Jon Barron colored-box two-column convention)
  const miscRows = [];

  // 5a. Competitions (hack)
  const hackEntries = entriesByGroup.get('hack') ?? [];
  if (hackEntries.length) {
    const items = hackEntries.map((entry) => {
      const title = tx(entry.title, lang).trim();
      const where = cleanLabel(tx(entry.metadata?.where, lang), lang);
      const when = cleanMonths(tx(entry.metadata?.when, lang));
      const res = competitions[entry.slug];
      const placeHtml = res
        ? (res.rank === 1
          ? ` — <span class="award"><strong>${esc(tx(res.label, lang))}</strong></span>`
          : ` — <em>${esc(tx(res.label, lang))}</em>`)
        : '';
      const meta = [where, when].filter(Boolean).join(', ');
      const extLinks = extractEntryLinks(entry, lang).map(({ label, href }) =>
        renderAnchor(href, label, { lang, dossierBase, publishedSlugs }),
      );
      const extHtml = extLinks.length ? ` <span class="paper-links">(${extLinks.join(' / ')})</span>` : '';
      return `          <div><a href="${esc(`${dossierBase}${entry.slug}/`)}">${esc(title)}</a>${placeHtml}${meta ? ` <span class="misc-item-meta">(${esc(meta)})</span>` : ''}${extHtml}</div>`;
    }).join('\n');

    miscRows.push(`      <div class="misc-row" id="competitions">
        <div class="misc-badge">
          <div class="colored-box" style="background-color: ${MISC_COLORS.hack};">
            <h2>${isEs ? 'Competiciones' : 'Competitions'}</h2>
          </div>
        </div>
        <div class="misc-links">
${items}
        </div>
      </div>`);
  }

  // 5b. Lab bench (lab)
  const labEntries = entriesByGroup.get('lab') ?? [];
  if (labEntries.length) {
    const items = labEntries.map((entry) => {
      const title = tx(entry.title, lang).trim();
      const where = cleanLabel(tx(entry.metadata?.where, lang), lang);
      const when = cleanMonths(tx(entry.metadata?.when, lang));
      const meta = [where, when].filter(Boolean).join(', ');
      const extLinks = extractEntryLinks(entry, lang).map(({ label, href }) =>
        renderAnchor(href, label, { lang, dossierBase, publishedSlugs }),
      );
      const extHtml = extLinks.length ? ` <span class="paper-links">(${extLinks.join(' / ')})</span>` : '';
      return `          <div><a href="${esc(`${dossierBase}${entry.slug}/`)}">${esc(title)}</a>${meta ? ` <span class="misc-item-meta">— ${esc(meta)}</span>` : ''}${extHtml}</div>`;
    }).join('\n');

    miscRows.push(`      <div class="misc-row" id="lab">
        <div class="misc-badge">
          <div class="colored-box" style="background-color: ${MISC_COLORS.lab};">
            <h2>${isEs ? 'Laboratorio' : 'Lab Bench'}</h2>
          </div>
        </div>
        <div class="misc-links">
${items}
        </div>
      </div>`);
  }

  // 5c. Entrepreneurship & Podcast (diary + podcast)
  const ventureItems = [];
  const diaryEntry = entriesBySlug.get('diary');
  const diaryCard = cardsById.get('diary');
  if (diaryEntry) {
    const blurb = tx(diaryCard?.blurb, lang).trim() || tx(diaryEntry.summary, lang).trim();
    ventureItems.push(
      `          <div><a href="${esc(`${dossierBase}diary/`)}"><strong>${esc(tx(diaryEntry.title, lang).trim())}</strong></a> <span class="misc-item-meta">(${esc(cleanMonths(tx(diaryEntry.metadata?.when, lang)))})</span> — ${esc(blurb)}</div>`,
    );
  }
  const podEntry = entriesBySlug.get('podcast');
  const podCard = cardsById.get('pod');
  if (podEntry) {
    const blurb = tx(podCard?.blurb, lang).trim() || tx(podEntry.summary, lang).trim();
    const extLinks = extractEntryLinks(podEntry, lang).map(({ label, href }) =>
      renderAnchor(href, label, { lang, dossierBase, publishedSlugs }),
    );
    const extHtml = extLinks.length ? ` <span class="paper-links">(${extLinks.join(' / ')})</span>` : '';
    ventureItems.push(
      `          <div><a href="${esc(`${dossierBase}podcast/`)}"><strong>${esc(tx(podEntry.title, lang).trim())}</strong></a> <span class="misc-item-meta">(${esc(cleanMonths(tx(podEntry.metadata?.when, lang)))})</span> — ${esc(blurb)}${extHtml}</div>`,
    );
  }
  if (ventureItems.length) {
    miscRows.push(`      <div class="misc-row" id="ventures">
        <div class="misc-badge">
          <div class="colored-box" style="background-color: ${MISC_COLORS.ventures};">
            <h2>${isEs ? 'Emprendimiento<br>y Podcast' : 'Ventures &amp;<br>Podcast'}</h2>
          </div>
        </div>
        <div class="misc-links">
${ventureItems.join('\n')}
        </div>
      </div>`);
  }

  // 5d. Volunteering (vol)
  const volEntries = entriesByGroup.get('vol') ?? [];
  if (volEntries.length) {
    const items = volEntries.map((entry) => {
      const title = tx(entry.title, lang).trim();
      const summary = tx(entry.summary, lang).trim();
      const where = cleanLabel(tx(entry.metadata?.where, lang), lang);
      const when = cleanMonths(tx(entry.metadata?.when, lang));
      const meta = [where, when].filter(Boolean).join(', ');
      return `          <div><a href="${esc(`${dossierBase}${entry.slug}/`)}">${esc(title)}</a>${meta ? ` <span class="misc-item-meta">(${esc(meta)})</span>` : ''}${summary ? ` — ${esc(summary)}` : ''}</div>`;
    }).join('\n');

    miscRows.push(`      <div class="misc-row" id="volunteering">
        <div class="misc-badge">
          <div class="colored-box" style="background-color: ${MISC_COLORS.vol};">
            <h2>${isEs ? 'Voluntariado' : 'Volunteering'}</h2>
          </div>
        </div>
        <div class="misc-links">
${items}
        </div>
      </div>`);
  }

  // 5e. Mobility & Travels
  const mobEntries = entriesByGroup.get('experiencias-internacionales') ?? [];
  const mobItems = mobEntries.map((entry) => {
    const title = tx(entry.title, lang).trim();
    const summary = tx(entry.summary, lang).trim();
    const where = cleanLabel(tx(entry.metadata?.where, lang), lang);
    const when = cleanMonths(tx(entry.metadata?.when, lang));
    const meta = [where, when].filter(Boolean).join(', ');
    return `          <div><a href="${esc(`${dossierBase}${entry.slug}/`)}">${esc(title)}</a>${meta ? ` <span class="misc-item-meta">(${esc(meta)})</span>` : ''}${summary ? ` — ${esc(summary)}` : ''}</div>`;
  });
  mobItems.push(
    `          <div><a href="${esc(travelsHref)}"><strong>${isEs ? 'Viajes' : 'Travels'}</strong></a></div>`,
  );
  miscRows.push(`      <div class="misc-row" id="mobility">
        <div class="misc-badge">
          <div class="colored-box" style="background-color: ${MISC_COLORS.mobility};">
            <h2>${isEs ? 'Movilidad<br>y Viajes' : 'Mobility &amp;<br>Travels'}</h2>
          </div>
        </div>
        <div class="misc-links">
${mobItems.join('\n')}
        </div>
      </div>`);

  // 5f. Languages & Off the CV
  const langCard = cardsById.get('langs');
  const langItems = [];
  if (Array.isArray(langCard?.langs)) {
    const langList = langCard.langs.map(([, label]) => tx(label, lang).trim()).join(' · ');
    langItems.push(
      `          <div><strong>${isEs ? 'Idiomas:' : 'Languages:'}</strong> ${esc(langList)}</div>`,
    );
  }
  const randomEntries = entriesByGroup.get('random') ?? [];
  for (const entry of randomEntries) {
    const title = tx(entry.title, lang).trim();
    const summary = tx(entry.summary, lang).trim();
    langItems.push(
      `          <div><a href="${esc(`${dossierBase}${entry.slug}/`)}">${esc(title)}</a>${summary ? ` — ${esc(summary)}` : ''}</div>`,
    );
  }
  if (langItems.length) {
    miscRows.push(`      <div class="misc-row" id="languages">
        <div class="misc-badge">
          <div class="colored-box" style="background-color: ${MISC_COLORS.langs};">
            <h2>${isEs ? 'Idiomas y<br>Fuera del CV' : 'Languages &amp;<br>Off the CV'}</h2>
          </div>
        </div>
        <div class="misc-links">
${langItems.join('\n')}
        </div>
      </div>`);
  }

  // 5g. Dynamic fallback for any newly-added group in entries.json / settings.json
  const knownGroups = new Set([
    'research',
    'repos',
    'work',
    'edu',
    'hack',
    'lab',
    'vol',
    'experiencias-internacionales',
    'random',
    '__unlisted__',
  ]);
  for (const [groupId, list] of entriesByGroup.entries()) {
    if (knownGroups.has(groupId) || list.length === 0) continue;
    const labelObj = groupsMeta.get(groupId)?.label;
    const heading = tx(labelObj, lang).trim() || groupId;
    const items = list.map((entry) => {
      const title = tx(entry.title, lang).trim();
      const summary = tx(entry.summary, lang).trim();
      const when = cleanMonths(tx(entry.metadata?.when, lang));
      return `          <div><a href="${esc(`${dossierBase}${entry.slug}/`)}">${esc(title)}</a>${when ? ` <span class="misc-item-meta">(${esc(when)})</span>` : ''}${summary ? ` — ${esc(summary)}` : ''}</div>`;
    }).join('\n');
    miscRows.push(`      <div class="misc-row" id="group-${esc(groupId)}">
        <div class="misc-badge">
          <div class="colored-box" style="background-color: ${MISC_COLORS.extra};">
            <h2>${esc(heading)}</h2>
          </div>
        </div>
        <div class="misc-links">
${items}
        </div>
      </div>`);
  }

  const body = `    <nav class="top-bar" aria-label="${isEs ? 'Idioma' : 'Language'}">
      ${renderLangSwitch(lang, langToggleHref)}
    </nav>

    <header class="bio">
      <div class="bio-text">
        <h1 class="name">Alejandro Treny Ortega</h1>
        <p>${bioP1}</p>
        <p>${bioP2}</p>
        <p class="bio-links">
          ${bioLinksHtml}
        </p>
      </div>
      <div class="bio-photo">
        <a href="${esc(`${rootPrefix}hoja/img/cover-portrait-l.webp`)}"><img src="${esc(`${rootPrefix}hoja/img/cover-portrait-s.webp`)}" srcset="${esc(`${rootPrefix}hoja/img/cover-portrait-s.webp`)} 640w, ${esc(`${rootPrefix}hoja/img/cover-portrait-l.webp`)} 1280w" sizes="(max-width: 640px) 148px, 280px" alt="Alejandro Treny Ortega" decoding="async"></a>
      </div>
    </header>

    <section class="section-header" id="research">
      <h2>${isEs ? 'Investigación' : 'Research'}</h2>
      <p>${researchIntroHtml}</p>
    </section>

    <section class="papers">
${researchRows}
    </section>

    <section class="section-header" id="projects">
      <h2>${isEs ? 'Proyectos y código' : 'Projects &amp; Code'}</h2>
      <p>${esc(repoIntro)}</p>
    </section>

    <section class="papers">
${repoRows}
    </section>

    <section class="section-header" id="experience">
      <h2>${isEs ? 'Experiencia' : 'Experience'}</h2>
      <p>${esc(workIntro)}</p>
    </section>

    <section class="papers">
${workRows}
    </section>

    <section class="section-header" id="education">
      <h2>${isEs ? 'Estudios' : 'Education'}</h2>
      <p>${esc(eduIntro)}</p>
    </section>

    <section class="papers">
${eduRows}
    </section>

    <section class="section-header" id="scholarships">
      <h2>${isEs ? 'Becas' : 'Scholarships'}</h2>
    </section>

    <section class="papers">
${scholarshipRows}
    </section>

    <section class="section-header" id="miscellanea">
      <h2>${isEs ? 'Miscelánea' : 'Miscellanea'}</h2>
    </section>

    <section class="miscellanea">
${miscRows.join('\n')}
    </section>`;

  return renderDocument({
    lang,
    title: 'Alejandro Treny Ortega',
    description: isEs
      ? 'Alejandro Treny Ortega — Máster en Ciencia de Datos y Machine Learning (UCL). Investigación, proyectos, experiencia y CV.'
      : 'Alejandro Treny Ortega — MSc Data Science & Machine Learning (UCL). Research, projects, experience, and CV.',
    rootPrefix,
    body,
  });
}

function renderDossierPage({ entry, lang, rootPrefix, homeHref, altLangHref, images, projectDashboards, publishedSlugs, competitions }) {
  const isEs = lang === 'es';
  const title = canonicalTitleOf(entry, lang);
  const canonicalSummary = RESEARCH_CANONICAL[entry.slug]?.summary
    ? tx(RESEARCH_CANONICAL[entry.slug].summary, lang).trim()
    : '';
  const summary = canonicalSummary || tx(entry.summary, lang).trim();
  const kicker = cleanLabel(tx(entry.metadata?.kicker, lang), lang);
  const where = cleanLabel(tx(entry.metadata?.where, lang), lang);
  const when = cleanMonths(tx(entry.metadata?.when, lang));
  const comp = competitions[entry.slug];
  const metaParts = [kicker, where, when, comp ? tx(comp.label, lang) : ''].filter(Boolean);

  const linkCtx = { lang, dossierBase: '../', publishedSlugs };
  const blocks = [...(entry.blocks ?? [])].sort((a, b) => a.position - b.position);

  // For Projects & Code dossiers, use the unified live dashboard capture as the
  // dossier hero figure (matching the homepage thumbnail) and skip disparate old covers.
  // Also attach supplemental photos (e.g. uploaded UCL photo) when a dossier has no image block.
  const isRepo = entry.metadata?.group === 'repos';
  const hasOwnImage = blocks.some((b) => b.type === 'image' && typeof b.props?.url === 'string' && b.props.url);
  const dash = (isRepo || !hasOwnImage) ? projectDashboards?.[entry.slug] : null;
  let replacedFirstImage = false;
  const dashFigureHtml = dash
    ? `      <figure class="dossier-figure">
        <img src="${esc(`${rootPrefix}${dash.large ?? dash.small}`)}" srcset="${esc(`${rootPrefix}${dash.small}`)} 640w, ${esc(`${rootPrefix}${dash.large}`)} 1280w" sizes="(max-width: 816px) 94vw, 768px" alt="${esc(title)}" loading="lazy" decoding="async">
      </figure>`
    : '';

  const renderedBlocks = blocks.map((block) => {
    const props = block.props ?? {};
    switch (block.type) {
      case 'divider':
        return '      <hr class="dossier-hr">';
      case 'text': {
        const text = tx(props.text, lang);
        if (!text.trim()) return '';
        const leadIn = tx(props.leadIn, lang).trim();
        const links = linksForLanguage(props.textLinks, localeOf(props.text, lang), text.length);
        const leadHtml = leadIn ? `<strong>${esc(leadIn)}</strong> ` : '';
        return `      <p>${leadHtml}${renderInlineText(text, links, linkCtx)}</p>`;
      }
      case 'list': {
        const items = Array.isArray(props.items) ? props.items : [];
        if (!items.length) return '';
        const lis = items.map((raw, i) => {
          const text = tx(raw, lang);
          const links = linksForLanguageAt(props.itemTextLinks, localeOf(raw, lang), i, text.length);
          return `        <li>${renderInlineText(text, links, linkCtx)}</li>`;
        }).join('\n');
        return `      <ul>\n${lis}\n      </ul>`;
      }
      case 'links': {
        const items = Array.isArray(props.items) ? props.items : [];
        const seen = new Set();
        const anchors = [];
        for (const item of items) {
          if (!Array.isArray(item) || typeof item[1] !== 'string') continue;
          const href = item[1].trim();
          if (!href || seen.has(href)) continue;
          seen.add(href);
          const rawLabel = tx(item[0], lang).trim();
          const label = rawLabel === 'Github' ? 'GitHub' : rawLabel;
          anchors.push(renderAnchor(href, label, linkCtx));
        }
        if (!anchors.length) return '';
        return `      <p class="dossier-links">${renderLinksBar(anchors)}</p>`;
      }
      case 'metrics': {
        const items = Array.isArray(props.items) ? props.items : [];
        if (!items.length) return '';
        const spans = items
          .filter((item) => Array.isArray(item))
          .map(([val, lbl]) => `<span><strong>${esc(tx(val, lang))}</strong>${esc(tx(lbl, lang))}</span>`)
          .join('\n        ');
        return `      <div class="dossier-metrics">\n        ${spans}\n      </div>`;
      }
      case 'image': {
        if (dash && !replacedFirstImage) {
          replacedFirstImage = true;
          return dashFigureHtml;
        }
        const url = typeof props.url === 'string' ? props.url : '';
        if (!url) return '';
        const variant = images[url];
        const srcSmall = variant?.small ? `${rootPrefix}${variant.small}` : url;
        const srcLarge = variant?.large ? `${rootPrefix}${variant.large}` : srcSmall;
        const srcset = variant?.small && variant?.large && variant.small !== variant.large
          ? ` srcset="${esc(srcSmall)} 640w, ${esc(srcLarge)} 1280w" sizes="(max-width: 816px) 94vw, 768px"`
          : '';
        const caption = cleanLabel(tx(props.caption, lang), lang);
        const alt = tx(props.alt, lang).trim() || caption || title;
        return `      <figure class="dossier-figure">
        <img src="${esc(srcLarge)}"${srcset} alt="${esc(alt)}" loading="lazy" decoding="async">
${caption ? `        <figcaption>${esc(caption)}</figcaption>\n` : ''}      </figure>`;
      }
      default:
        return '';
    }
  }).filter(Boolean).join('\n');

  const trailingDashHtml = dash && !replacedFirstImage ? `\n${dashFigureHtml}` : '';

  const body = `    <nav class="dossier-nav">
      <a href="${esc(homeHref)}">&larr; ${isEs ? 'Volver al inicio' : 'Back to homepage'}</a>
      ${renderLangSwitch(lang, altLangHref)}
    </nav>

    <header class="dossier-head">
      <h1>${esc(title)}</h1>
${summary ? `      <p class="dossier-sub">${esc(summary)}</p>\n` : ''}${metaParts.length ? `      <p class="dossier-meta">${esc(metaParts.join(' · '))}</p>\n` : ''}    </header>

    <article class="dossier-body">
${renderedBlocks}${trailingDashHtml}
    </article>

    <footer class="site-footer">
      <p><a href="${esc(homeHref)}">&larr; Alejandro Treny Ortega</a></p>
    </footer>`;

  return renderDocument({
    lang,
    title: `${title} — Alejandro Treny Ortega`,
    description: summary || `${title} — Alejandro Treny Ortega`,
    rootPrefix,
    body,
  });
}

function renderTravelsPage({ lang, rootPrefix, homeHref, altLangHref, passport, countryNames, cities, posterLede, images }) {
  const isEs = lang === 'es';

  const resolvedNames = { ...countryNames };
  const stampById = new Map();
  for (const stamp of passport) {
    if (stamp.id) stampById.set(stamp.id, stamp);
    if (stamp.code && stamp.place) resolvedNames[stamp.code] = stamp.place;
  }

  const cards = cities.flatMap((city) => {
    const cityName = isEs ? city.es : (city.en || city.es);
    const countryName = tx(resolvedNames[city.code], lang).trim();
    const key = city.photoKind === 'local'
      ? `local:places/${city.photoRef}`
      : stampById.get(city.photoRef)?.assetUrl;
    const variant = key ? images[key] : null;
    if (!variant && !key) return [];
    const srcSmall = variant?.small ? `${rootPrefix}${variant.small}` : key;
    const srcLarge = variant?.large ? `${rootPrefix}${variant.large}` : srcSmall;
    const srcset = variant?.small && variant?.large && variant.small !== variant.large
      ? ` srcset="${esc(srcSmall)} 640w, ${esc(srcLarge)} 1280w" sizes="(max-width: 640px) 46vw, 248px"`
      : '';
    const countryMeta = countryName && countryName !== cityName
      ? ` <span class="misc-item-meta">(${esc(countryName)})</span>`
      : '';
    return [`        <figure class="travel-card">
          <a href="${esc(srcLarge)}"><img src="${esc(srcSmall)}"${srcset} alt="${esc(countryName && countryName !== cityName ? `${cityName}, ${countryName}` : cityName)}" loading="lazy" decoding="async"></a>
          <figcaption>
            <strong>${esc(cityName)}</strong>${countryMeta}
          </figcaption>
        </figure>`];
  }).join('\n');

  const pageTitle = isEs ? 'Viajes' : 'Travels';

  const body = `    <nav class="dossier-nav">
      <a href="${esc(homeHref)}">&larr; ${isEs ? 'Volver al inicio' : 'Back to homepage'}</a>
      ${renderLangSwitch(lang, altLangHref)}
    </nav>

    <header class="dossier-head">
      <h1>${esc(pageTitle)}</h1>
      <p class="dossier-sub">${esc(tx(posterLede, lang))}</p>
    </header>

    <section class="dossier-body">
      <div class="travel-grid">
${cards}
      </div>
    </section>

    <footer class="site-footer">
      <p><a href="${esc(homeHref)}">&larr; Alejandro Treny Ortega</a></p>
    </footer>`;

  return renderDocument({
    lang,
    title: `${pageTitle} — Alejandro Treny Ortega`,
    description: tx(posterLede, lang),
    rootPrefix,
    body,
  });
}

function renderCvPage({ lang, rootPrefix, homeHref, altLangHref, emailHref, linkedinHref }) {
  const isEs = lang === 'es';
  const emailAddress = emailHref.replace(/^mailto:/i, '');
  const mailtoWithSubject = `${emailHref}?subject=${encodeURIComponent(isEs ? 'Solicitud de CV' : 'CV request')}`;
  const pageTitle = 'CV';
  const intro = isEs
    ? 'Prefiero no dejar el CV descargable en abierto por aquí. Si lo necesitas, escríbeme y te mando encantado una copia actualizada.'
    : 'I prefer not to keep my CV publicly downloadable here. If you need a copy, feel free to get in touch and I will gladly send you an up-to-date version.';

  const linksHtml = renderLinksBar([
    `<a href="${esc(mailtoWithSubject)}">${esc(emailAddress)}</a>`,
    `<a href="${esc(linkedinHref)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>`,
  ]);

  const body = `    <nav class="dossier-nav">
      <a href="${esc(homeHref)}">&larr; ${isEs ? 'Volver al inicio' : 'Back to homepage'}</a>
      ${renderLangSwitch(lang, altLangHref)}
    </nav>

    <header class="dossier-head">
      <h1>${pageTitle}</h1>
    </header>

    <article class="dossier-body">
      <p>${esc(intro)}</p>
      <p class="dossier-links">${linksHtml}</p>
    </article>

    <footer class="site-footer">
      <p><a href="${esc(homeHref)}">&larr; Alejandro Treny Ortega</a></p>
    </footer>`;

  return renderDocument({
    lang,
    title: `${pageTitle} — Alejandro Treny Ortega`,
    description: intro,
    rootPrefix,
    body,
  });
}

export function buildJonBarron() {
  const rawEntries = JSON.parse(readFileSync(ENTRIES_PATH, 'utf8'));
  const rawSettings = JSON.parse(readFileSync(SETTINGS_PATH, 'utf8'));
  const images = JSON.parse(readFileSync(IMAGES_PATH, 'utf8'));
  const projectDashboards = existsSync(PROJECT_DASHBOARDS_PATH)
    ? JSON.parse(readFileSync(PROJECT_DASHBOARDS_PATH, 'utf8'))
    : {};

  const settingsMap = Object.fromEntries(rawSettings.map((row) => [row.key, row.value]));
  const board = settingsMap.board ?? { cards: [], groups: [] };
  const passport = Array.isArray(settingsMap['board.passport']) ? settingsMap['board.passport'] : [];

  const cardsById = new Map((board.cards ?? []).map((card) => [card.id, card]));
  const groupsMeta = new Map((board.groups ?? []).map((group) => [group.id, group]));

  const basePublished = rawEntries
    .filter((entry) => entry.status === 'published' && !OFF_SHEET.has(entry.slug))
    .map(hydrateEntry);
  const existingSlugs = new Set(basePublished.map((entry) => entry.slug));
  const publishedEntries = [
    ...basePublished,
    ...SUPPLEMENTAL_ENTRIES.filter((entry) => !existingSlugs.has(entry.slug)),
  ];

  const publishedSlugs = new Set(publishedEntries.map((entry) => entry.slug));
  const entriesBySlug = new Map(publishedEntries.map((entry) => [entry.slug, entry]));
  const entriesByGroup = new Map();

  for (const entry of publishedEntries) {
    const groupId = entry.metadata?.group || '__unlisted__';
    const list = entriesByGroup.get(groupId) ?? [];
    list.push(entry);
    entriesByGroup.set(groupId, list);
  }
  for (const list of entriesByGroup.values()) {
    list.sort((a, b) => {
      const ao = typeof a.metadata?.order === 'number' ? a.metadata.order : Infinity;
      const bo = typeof b.metadata?.order === 'number' ? b.metadata.order : Infinity;
      return ao - bo;
    });
  }

  const competitions = parseCompetitionResults();
  const awards = parseAwards();
  const posterLede = parsePosterLede();
  const { countryNames, cities } = parseCitiesData();

  // Copy favicon SVG into public/hoja/folio.svg so static pages need zero Vite asset bundling.
  const folioSrc = resolve(ROOT, 'src/hoja/folio.svg');
  if (existsSync(folioSrc)) {
    const folioDest = resolve(PUBLIC_DIR, 'hoja/folio.svg');
    mkdirSync(dirname(folioDest), { recursive: true });
    copyFileSync(folioSrc, folioDest);
  }

  // Clean generated directories before regenerating so removed dossiers or PDFs never linger.
  for (const dir of ['d', 'es', 'logos', 'travels', 'cv', 'data']) {
    rmSync(resolve(PUBLIC_DIR, dir), { recursive: true, force: true });
  }

  const shared = {
    entriesByGroup,
    entriesBySlug,
    cardsById,
    groupsMeta,
    images,
    projectDashboards,
    publishedSlugs,
    competitions,
    awards,
  };

  // Homepages: EN default (/) and ES (/es/) with official institution logos on homepage
  // and personal photos preserved inside each dossier page (/d/<slug>/).
  writeHtml(
    'index.html',
    renderHomepage({
      ...shared,
      lang: 'en',
      rootPrefix: './',
      dossierBase: 'd/',
      travelsHref: 'travels/',
      cvHref: 'cv/',
      langToggleHref: 'es/',
    }),
  );
  writeHtml(
    'public/es/index.html',
    renderHomepage({
      ...shared,
      lang: 'es',
      rootPrefix: '../',
      dossierBase: 'd/',
      travelsHref: 'travels/',
      cvHref: 'cv/',
      langToggleHref: '../',
    }),
  );

  // All published dossiers in both EN (/d/<slug>/) and ES (/es/d/<slug>/)
  for (const entry of publishedEntries) {
    if (entry.metadata?.noDossier) continue;
    writeHtml(
      `public/d/${entry.slug}/index.html`,
      renderDossierPage({
        entry,
        lang: 'en',
        rootPrefix: '../../',
        homeHref: '../../',
        altLangHref: `../../es/d/${entry.slug}/`,
        images,
        projectDashboards,
        publishedSlugs,
        competitions,
      }),
    );
    writeHtml(
      `public/es/d/${entry.slug}/index.html`,
      renderDossierPage({
        entry,
        lang: 'es',
        rootPrefix: '../../../',
        homeHref: '../../',
        altLangHref: `../../../d/${entry.slug}/`,
        images,
        projectDashboards,
        publishedSlugs,
        competitions,
      }),
    );
  }

  // Travels (/travels/ and /es/travels/) — one photograph per city
  writeHtml(
    'public/travels/index.html',
    renderTravelsPage({
      lang: 'en',
      rootPrefix: '../',
      homeHref: '../',
      altLangHref: '../es/travels/',
      passport,
      countryNames,
      cities,
      posterLede,
      images,
    }),
  );
  writeHtml(
    'public/es/travels/index.html',
    renderTravelsPage({
      lang: 'es',
      rootPrefix: '../../',
      homeHref: '../',
      altLangHref: '../../travels/',
      passport,
      countryNames,
      cities,
      posterLede,
      images,
    }),
  );

  // CV request / contact page (/cv/ and /es/cv/) — no public PDF download
  const contactCard = cardsById.get('contact');
  const contactLinks = Array.isArray(contactCard?.links) ? contactCard.links : [];
  const emailHref = contactLinks.find(([, href]) => typeof href === 'string' && href.startsWith('mailto:'))?.[1]
    ?? 'mailto:alejandrotreny100@gmail.com';
  const linkedinHref = contactLinks.find(([, href]) => typeof href === 'string' && href.includes('linkedin.com'))?.[1]
    ?? 'https://linkedin.com/in/aleetreny';

  writeHtml(
    'public/cv/index.html',
    renderCvPage({
      lang: 'en',
      rootPrefix: '../',
      homeHref: '../',
      altLangHref: '../es/cv/',
      emailHref,
      linkedinHref,
    }),
  );
  writeHtml(
    'public/es/cv/index.html',
    renderCvPage({
      lang: 'es',
      rootPrefix: '../../',
      homeHref: '../',
      altLangHref: '../../cv/',
      emailHref,
      linkedinHref,
    }),
  );

  return {
    dossiers: publishedEntries.length,
    stamps: passport.length,
    cities: cities.length,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const summary = buildJonBarron();
  console.log(
    `Jon Barron site generated: EN + ES homepages, ${summary.dossiers} dossiers (x2), and travels (${summary.stamps} stamps, ${summary.cities} cities).`,
  );
}
