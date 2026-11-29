// Bright-star sampler for the Málaga chart. The 111 Bayer/Flamsteed
// designations and J2000 coordinates were cross-checked against the Yale Bright
// Star Catalogue (VizieR V/50). Visual magnitudes are representative and can
// describe unresolved systems. Stick figures are drawn from the selected stars.

export type Star = {
  /** Short catalogue id (used by constellation segments). */
  id: string;
  /** Proper or Bayer name. */
  name: string;
  /** Bayer designation + constellation, e.g. "α UMi". */
  bayer: string;
  /** Right ascension J2000, decimal hours [0, 24). */
  ra: number;
  /** Declination J2000, decimal degrees [-90, 90]. */
  dec: number;
  /** Visual apparent magnitude (V). */
  mag: number;
};

export type Constellation = {
  code: string;
  name: { es: string; en: string };
  /** Pairs of star IDs forming traditional asterism segments. */
  lines: ReadonlyArray<readonly [string, string]>;
};

export const STARS: readonly Star[] = [
  // ---- Ursa Minor ----
  { id: 'polaris', name: 'Polaris', bayer: 'α UMi', ra: 2.5303, dec: 89.2641, mag: 1.98 },
  { id: 'yildun', name: 'Yildun', bayer: 'δ UMi', ra: 17.5369, dec: 86.5863, mag: 4.35 },
  { id: 'eps_umi', name: 'ε UMi', bayer: 'ε UMi', ra: 16.7662, dec: 82.0373, mag: 4.21 },
  { id: 'zeta_umi', name: 'ζ UMi', bayer: 'ζ UMi', ra: 15.7344, dec: 77.7945, mag: 4.32 },
  { id: 'kochab', name: 'Kochab', bayer: 'β UMi', ra: 14.8451, dec: 74.1555, mag: 2.08 },
  { id: 'pherkad', name: 'Pherkad', bayer: 'γ UMi', ra: 15.3455, dec: 71.8340, mag: 3.05 },
  { id: 'eta_umi', name: 'η UMi', bayer: 'η UMi', ra: 16.2918, dec: 75.7553, mag: 4.95 },

  // ---- Ursa Major ----
  { id: 'dubhe', name: 'Dubhe', bayer: 'α UMa', ra: 11.0621, dec: 61.7510, mag: 1.79 },
  { id: 'merak', name: 'Merak', bayer: 'β UMa', ra: 11.0307, dec: 56.3824, mag: 2.37 },
  { id: 'phecda', name: 'Phecda', bayer: 'γ UMa', ra: 11.8972, dec: 53.6948, mag: 2.44 },
  { id: 'megrez', name: 'Megrez', bayer: 'δ UMa', ra: 12.2570, dec: 57.0326, mag: 3.31 },
  { id: 'alioth', name: 'Alioth', bayer: 'ε UMa', ra: 12.9005, dec: 55.9598, mag: 1.77 },
  { id: 'mizar', name: 'Mizar', bayer: 'ζ UMa', ra: 13.3988, dec: 54.9254, mag: 2.23 },
  { id: 'alkaid', name: 'Alkaid', bayer: 'η UMa', ra: 13.7923, dec: 49.3133, mag: 1.86 },

  // ---- Cassiopeia ----
  { id: 'caph', name: 'Caph', bayer: 'β Cas', ra: 0.1529, dec: 59.1498, mag: 2.27 },
  { id: 'schedar', name: 'Schedar', bayer: 'α Cas', ra: 0.6751, dec: 56.5373, mag: 2.23 },
  { id: 'navi', name: 'Navi', bayer: 'γ Cas', ra: 0.9451, dec: 60.7167, mag: 2.47 },
  { id: 'ruchbah', name: 'Ruchbah', bayer: 'δ Cas', ra: 1.4303, dec: 60.2353, mag: 2.68 },
  { id: 'segin', name: 'Segin', bayer: 'ε Cas', ra: 1.9066, dec: 63.6701, mag: 3.37 },

  // ---- Orion ----
  { id: 'betelgeuse', name: 'Betelgeuse', bayer: 'α Ori', ra: 5.9195, dec: 7.4071, mag: 0.42 },
  { id: 'rigel', name: 'Rigel', bayer: 'β Ori', ra: 5.2423, dec: -8.2016, mag: 0.13 },
  { id: 'bellatrix', name: 'Bellatrix', bayer: 'γ Ori', ra: 5.4189, dec: 6.3497, mag: 1.64 },
  { id: 'mintaka', name: 'Mintaka', bayer: 'δ Ori', ra: 5.5334, dec: -0.2991, mag: 2.23 },
  { id: 'alnilam', name: 'Alnilam', bayer: 'ε Ori', ra: 5.6036, dec: -1.2019, mag: 1.69 },
  { id: 'alnitak', name: 'Alnitak', bayer: 'ζ Ori', ra: 5.6793, dec: -1.9426, mag: 1.77 },
  { id: 'saiph', name: 'Saiph', bayer: 'κ Ori', ra: 5.7959, dec: -9.6696, mag: 2.09 },
  { id: 'meissa', name: 'Meissa', bayer: 'λ Ori', ra: 5.5856, dec: 9.9342, mag: 3.33 },

  // ---- Canis Major & Canis Minor ----
  { id: 'sirius', name: 'Sirius', bayer: 'α CMa', ra: 6.7525, dec: -16.7161, mag: -1.46 },
  { id: 'mirzam', name: 'Mirzam', bayer: 'β CMa', ra: 6.3783, dec: -17.9559, mag: 1.98 },
  { id: 'adhara', name: 'Adhara', bayer: 'ε CMa', ra: 6.9771, dec: -28.9721, mag: 1.50 },
  { id: 'wezen', name: 'Wezen', bayer: 'δ CMa', ra: 7.1398, dec: -26.3932, mag: 1.84 },
  { id: 'aludra', name: 'Aludra', bayer: 'η CMa', ra: 7.4016, dec: -29.3031, mag: 2.45 },
  { id: 'procyon', name: 'Procyon', bayer: 'α CMi', ra: 7.6550, dec: 5.2250, mag: 0.34 },
  { id: 'gomeisa', name: 'Gomeisa', bayer: 'β CMi', ra: 7.4525, dec: 8.2893, mag: 2.89 },

  // ---- Taurus ----
  { id: 'aldebaran', name: 'Aldebaran', bayer: 'α Tau', ra: 4.5987, dec: 16.5093, mag: 0.86 },
  { id: 'elnath', name: 'Elnath', bayer: 'β Tau', ra: 5.4382, dec: 28.6075, mag: 1.65 },
  { id: 'alcyone', name: 'Alcyone', bayer: 'η Tau', ra: 3.7914, dec: 24.1051, mag: 2.87 },
  { id: 'tianguan', name: 'Tianguan', bayer: 'ζ Tau', ra: 5.6274, dec: 21.1425, mag: 3.00 },
  { id: 'hyadum1', name: 'Prima Hyadum', bayer: 'γ Tau', ra: 4.3299, dec: 15.6276, mag: 3.65 },
  { id: 'ain', name: 'Ain', bayer: 'ε Tau', ra: 4.4769, dec: 19.1804, mag: 3.53 },

  // ---- Gemini ----
  { id: 'castor', name: 'Castor', bayer: 'α Gem', ra: 7.5767, dec: 31.8883, mag: 1.58 },
  { id: 'pollux', name: 'Pollux', bayer: 'β Gem', ra: 7.7553, dec: 28.0262, mag: 1.14 },
  { id: 'alhena', name: 'Alhena', bayer: 'γ Gem', ra: 6.6285, dec: 16.3993, mag: 1.93 },
  { id: 'wasat', name: 'Wasat', bayer: 'δ Gem', ra: 7.3354, dec: 21.9823, mag: 3.53 },
  { id: 'mebsuta', name: 'Mebsuta', bayer: 'ε Gem', ra: 6.7322, dec: 25.1311, mag: 2.98 },
  { id: 'tejat', name: 'Tejat', bayer: 'μ Gem', ra: 6.3827, dec: 22.5136, mag: 2.88 },

  // ---- Auriga ----
  { id: 'capella', name: 'Capella', bayer: 'α Aur', ra: 5.2782, dec: 45.9980, mag: 0.08 },
  { id: 'menkalinan', name: 'Menkalinan', bayer: 'β Aur', ra: 5.9921, dec: 44.9474, mag: 1.90 },
  { id: 'mahasim', name: 'Mahasim', bayer: 'θ Aur', ra: 5.9951, dec: 37.2126, mag: 2.62 },
  { id: 'hassaleh', name: 'Hassaleh', bayer: 'ι Aur', ra: 4.9499, dec: 33.1661, mag: 2.69 },

  // ---- Cygnus ----
  { id: 'deneb', name: 'Deneb', bayer: 'α Cyg', ra: 20.6905, dec: 45.2803, mag: 1.25 },
  { id: 'sadr', name: 'Sadr', bayer: 'γ Cyg', ra: 20.3705, dec: 40.2567, mag: 2.20 },
  { id: 'albireo', name: 'Albireo', bayer: 'β Cyg', ra: 19.5120, dec: 27.9597, mag: 3.08 },
  { id: 'gienah_cyg', name: 'Aljanah', bayer: 'ε Cyg', ra: 20.7702, dec: 33.9703, mag: 2.46 },
  { id: 'fawaris', name: 'Fawaris', bayer: 'δ Cyg', ra: 19.7496, dec: 45.1308, mag: 2.87 },

  // ---- Lyra ----
  { id: 'vega', name: 'Vega', bayer: 'α Lyr', ra: 18.6156, dec: 38.7837, mag: 0.03 },
  { id: 'sheliak', name: 'Sheliak', bayer: 'β Lyr', ra: 18.8347, dec: 33.3627, mag: 3.52 },
  { id: 'sulafat', name: 'Sulafat', bayer: 'γ Lyr', ra: 18.9824, dec: 32.6896, mag: 3.24 },
  { id: 'delta_lyr', name: 'δ Lyr', bayer: 'δ Lyr', ra: 18.9084, dec: 36.8986, mag: 4.22 },
  { id: 'zeta_lyr', name: 'ζ Lyr', bayer: 'ζ Lyr', ra: 18.7462, dec: 37.6051, mag: 4.34 },

  // ---- Aquila ----
  { id: 'altair', name: 'Altair', bayer: 'α Aql', ra: 19.8464, dec: 8.8683, mag: 0.76 },
  { id: 'tarazed', name: 'Tarazed', bayer: 'γ Aql', ra: 19.7710, dec: 10.6133, mag: 2.72 },
  { id: 'alshain', name: 'Alshain', bayer: 'β Aql', ra: 19.9219, dec: 6.4068, mag: 3.71 },
  { id: 'okab', name: 'Okab', bayer: 'ζ Aql', ra: 19.0902, dec: 13.8635, mag: 2.99 },
  { id: 'theta_aql', name: 'θ Aql', bayer: 'θ Aql', ra: 20.1884, dec: -0.8215, mag: 3.24 },

  // ---- Leo ----
  { id: 'regulus', name: 'Regulus', bayer: 'α Leo', ra: 10.1395, dec: 11.9672, mag: 1.35 },
  { id: 'denebola', name: 'Denebola', bayer: 'β Leo', ra: 11.8177, dec: 14.5721, mag: 2.14 },
  { id: 'algieba', name: 'Algieba', bayer: 'γ Leo', ra: 10.3329, dec: 19.8415, mag: 2.01 },
  { id: 'zosma', name: 'Zosma', bayer: 'δ Leo', ra: 11.2351, dec: 20.5237, mag: 2.56 },
  { id: 'chertan', name: 'Chertan', bayer: 'θ Leo', ra: 11.2373, dec: 15.4296, mag: 3.34 },
  { id: 'adhaf', name: 'Adhafera', bayer: 'ζ Leo', ra: 10.2782, dec: 23.4173, mag: 3.44 },
  { id: 'rasalas', name: 'Rasalas', bayer: 'μ Leo', ra: 9.8794, dec: 26.0070, mag: 3.88 },
  { id: 'eta_leo', name: 'η Leo', bayer: 'η Leo', ra: 10.1222, dec: 16.7627, mag: 3.52 },

  // ---- Boötes ----
  { id: 'arcturus', name: 'Arcturus', bayer: 'α Boo', ra: 14.2610, dec: 19.1824, mag: -0.05 },
  { id: 'izar', name: 'Izar', bayer: 'ε Boo', ra: 14.7498, dec: 27.0742, mag: 2.37 },
  { id: 'muphrid', name: 'Muphrid', bayer: 'η Boo', ra: 13.9114, dec: 18.3977, mag: 2.68 },
  { id: 'seginus', name: 'Seginus', bayer: 'γ Boo', ra: 14.5346, dec: 38.3083, mag: 3.03 },
  { id: 'nekkar', name: 'Nekkar', bayer: 'β Boo', ra: 15.0323, dec: 40.3906, mag: 3.50 },
  { id: 'delta_boo', name: 'δ Boo', bayer: 'δ Boo', ra: 15.2584, dec: 33.3148, mag: 3.47 },

  // ---- Pegasus & Andromeda ----
  { id: 'alpheratz', name: 'Alpheratz', bayer: 'α And', ra: 0.1398, dec: 29.0904, mag: 2.06 },
  { id: 'mirach', name: 'Mirach', bayer: 'β And', ra: 1.1622, dec: 35.6206, mag: 2.06 },
  { id: 'almach', name: 'Almach', bayer: 'γ And', ra: 2.0650, dec: 42.3297, mag: 2.18 },
  { id: 'scheat', name: 'Scheat', bayer: 'β Peg', ra: 23.0629, dec: 28.0828, mag: 2.42 },
  { id: 'markab', name: 'Markab', bayer: 'α Peg', ra: 23.0793, dec: 15.2053, mag: 2.49 },
  { id: 'algenib', name: 'Algenib', bayer: 'γ Peg', ra: 0.2206, dec: 15.1836, mag: 2.83 },
  { id: 'enif', name: 'Enif', bayer: 'ε Peg', ra: 21.7364, dec: 9.8750, mag: 2.38 },

  // ---- Perseus ----
  { id: 'mirfak', name: 'Mirfak', bayer: 'α Per', ra: 3.4054, dec: 49.8612, mag: 1.79 },
  { id: 'algol', name: 'Algol', bayer: 'β Per', ra: 3.1361, dec: 40.9556, mag: 2.12 },
  { id: 'delta_per', name: 'δ Per', bayer: 'δ Per', ra: 3.7153, dec: 47.7875, mag: 3.01 },
  { id: 'zeta_per', name: 'ζ Per', bayer: 'ζ Per', ra: 3.9024, dec: 31.8836, mag: 2.85 },
  { id: 'eps_per', name: 'ε Per', bayer: 'ε Per', ra: 3.9642, dec: 40.0102, mag: 2.89 },
  { id: 'gamma_per', name: 'γ Per', bayer: 'γ Per', ra: 3.0799, dec: 53.5064, mag: 2.93 },

  // ---- Scorpius ----
  { id: 'antares', name: 'Antares', bayer: 'α Sco', ra: 16.4901, dec: -26.4320, mag: 0.96 },
  { id: 'shaula', name: 'Shaula', bayer: 'λ Sco', ra: 17.5601, dec: -37.1038, mag: 1.63 },
  { id: 'sargas', name: 'Sargas', bayer: 'θ Sco', ra: 17.6219, dec: -42.9978, mag: 1.87 },
  { id: 'dschubba', name: 'Dschubba', bayer: 'δ Sco', ra: 16.0056, dec: -22.6217, mag: 2.32 },
  { id: 'acrab', name: 'Acrab', bayer: 'β Sco', ra: 16.0906, dec: -19.8055, mag: 2.62 },
  { id: 'larawag', name: 'Larawag', bayer: 'ε Sco', ra: 16.8361, dec: -34.2932, mag: 2.29 },

  // ---- Virgo & Other Iconic Reference Stars ----
  { id: 'spica', name: 'Spica', bayer: 'α Vir', ra: 13.4199, dec: -11.1613, mag: 0.97 },
  { id: 'porrima', name: 'Porrima', bayer: 'γ Vir', ra: 12.6943, dec: -1.4494, mag: 2.74 },
  { id: 'vindemiatrix', name: 'Vindemiatrix', bayer: 'ε Vir', ra: 13.0363, dec: 10.9591, mag: 2.83 },
  { id: 'fomalhaut', name: 'Fomalhaut', bayer: 'α PsA', ra: 22.9608, dec: -29.6222, mag: 1.16 },
  { id: 'alphecca', name: 'Alphecca', bayer: 'α CrB', ra: 15.5781, dec: 26.7147, mag: 2.23 },
  { id: 'rasalhague', name: 'Rasalhague', bayer: 'α Oph', ra: 17.5822, dec: 12.5600, mag: 2.08 },
  { id: 'eltanin', name: 'Eltanin', bayer: 'γ Dra', ra: 17.9434, dec: 51.4889, mag: 2.23 },
  { id: 'rastaban', name: 'Rastaban', bayer: 'β Dra', ra: 17.5072, dec: 52.3014, mag: 2.79 },
  { id: 'hamal', name: 'Hamal', bayer: 'α Ari', ra: 2.1196, dec: 23.4624, mag: 2.00 },
  { id: 'diphda', name: 'Diphda', bayer: 'β Cet', ra: 0.7265, dec: -17.9866, mag: 2.04 },
  { id: 'alphard', name: 'Alphard', bayer: 'α Hya', ra: 9.4598, dec: -8.6586, mag: 1.98 },
  { id: 'kaus_aus', name: 'Kaus Australis', bayer: 'ε Sgr', ra: 18.4029, dec: -34.3846, mag: 1.85 },
  { id: 'nunki', name: 'Nunki', bayer: 'σ Sgr', ra: 18.9211, dec: -26.2967, mag: 2.05 },
];

export const CONSTELLATIONS: readonly Constellation[] = [
  {
    code: 'UMi',
    name: { es: 'Osa Menor', en: 'Ursa Minor' },
    lines: [
      ['polaris', 'yildun'],
      ['yildun', 'eps_umi'],
      ['eps_umi', 'zeta_umi'],
      ['zeta_umi', 'kochab'],
      ['kochab', 'pherkad'],
      ['pherkad', 'eta_umi'],
      ['eta_umi', 'zeta_umi'],
    ],
  },
  {
    code: 'UMa',
    name: { es: 'Osa Mayor', en: 'Ursa Major' },
    lines: [
      ['dubhe', 'merak'],
      ['merak', 'phecda'],
      ['phecda', 'megrez'],
      ['megrez', 'dubhe'],
      ['megrez', 'alioth'],
      ['alioth', 'mizar'],
      ['mizar', 'alkaid'],
    ],
  },
  {
    code: 'Cas',
    name: { es: 'Casiopea', en: 'Cassiopeia' },
    lines: [
      ['caph', 'schedar'],
      ['schedar', 'navi'],
      ['navi', 'ruchbah'],
      ['ruchbah', 'segin'],
    ],
  },
  {
    code: 'Ori',
    name: { es: 'Orión', en: 'Orion' },
    lines: [
      ['meissa', 'betelgeuse'],
      ['meissa', 'bellatrix'],
      ['betelgeuse', 'alnitak'],
      ['bellatrix', 'mintaka'],
      ['mintaka', 'alnilam'],
      ['alnilam', 'alnitak'],
      ['mintaka', 'rigel'],
      ['alnitak', 'saiph'],
      ['rigel', 'saiph'],
    ],
  },
  {
    code: 'CMa',
    name: { es: 'Can Mayor', en: 'Canis Major' },
    lines: [
      ['mirzam', 'sirius'],
      ['sirius', 'wezen'],
      ['wezen', 'adhara'],
      ['wezen', 'aludra'],
    ],
  },
  {
    code: 'Tau',
    name: { es: 'Tauro', en: 'Taurus' },
    lines: [
      ['alcyone', 'ain'],
      ['ain', 'hyadum1'],
      ['hyadum1', 'aldebaran'],
      ['ain', 'elnath'],
      ['aldebaran', 'tianguan'],
    ],
  },
  {
    code: 'Gem',
    name: { es: 'Géminis', en: 'Gemini' },
    lines: [
      ['castor', 'pollux'],
      ['castor', 'mebsuta'],
      ['mebsuta', 'tejat'],
      ['pollux', 'wasat'],
      ['wasat', 'alhena'],
    ],
  },
  {
    code: 'Aur',
    name: { es: 'Auriga', en: 'Auriga' },
    lines: [
      ['capella', 'menkalinan'],
      ['menkalinan', 'mahasim'],
      ['mahasim', 'elnath'],
      ['elnath', 'hassaleh'],
      ['hassaleh', 'capella'],
    ],
  },
  {
    code: 'Cyg',
    name: { es: 'Cisne', en: 'Cygnus' },
    lines: [
      ['deneb', 'sadr'],
      ['sadr', 'albireo'],
      ['fawaris', 'sadr'],
      ['sadr', 'gienah_cyg'],
    ],
  },
  {
    code: 'Lyr',
    name: { es: 'Lira', en: 'Lyra' },
    lines: [
      ['vega', 'zeta_lyr'],
      ['zeta_lyr', 'delta_lyr'],
      ['zeta_lyr', 'sheliak'],
      ['sheliak', 'sulafat'],
      ['sulafat', 'delta_lyr'],
    ],
  },
  {
    code: 'Aql',
    name: { es: 'Águila', en: 'Aquila' },
    lines: [
      ['tarazed', 'altair'],
      ['altair', 'alshain'],
      ['okab', 'altair'],
      ['alshain', 'theta_aql'],
    ],
  },
  {
    code: 'Leo',
    name: { es: 'Leo', en: 'Leo' },
    lines: [
      ['rasalas', 'adhaf'],
      ['adhaf', 'algieba'],
      ['algieba', 'eta_leo'],
      ['eta_leo', 'regulus'],
      ['algieba', 'zosma'],
      ['zosma', 'denebola'],
      ['denebola', 'chertan'],
      ['chertan', 'regulus'],
      ['zosma', 'chertan'],
    ],
  },
  {
    code: 'Boo',
    name: { es: 'Boyero', en: 'Boötes' },
    lines: [
      ['muphrid', 'arcturus'],
      ['arcturus', 'izar'],
      ['izar', 'delta_boo'],
      ['delta_boo', 'nekkar'],
      ['nekkar', 'seginus'],
      ['seginus', 'arcturus'],
    ],
  },
  {
    code: 'Peg',
    name: { es: 'Pegaso', en: 'Pegasus' },
    lines: [
      ['alpheratz', 'scheat'],
      ['scheat', 'markab'],
      ['markab', 'algenib'],
      ['algenib', 'alpheratz'],
      ['markab', 'enif'],
    ],
  },
  {
    code: 'And',
    name: { es: 'Andrómeda', en: 'Andromeda' },
    lines: [
      ['alpheratz', 'mirach'],
      ['mirach', 'almach'],
    ],
  },
  {
    code: 'Per',
    name: { es: 'Perseo', en: 'Perseus' },
    lines: [
      ['gamma_per', 'mirfak'],
      ['mirfak', 'delta_per'],
      ['mirfak', 'algol'],
      ['delta_per', 'eps_per'],
      ['eps_per', 'zeta_per'],
    ],
  },
  {
    code: 'Sco',
    name: { es: 'Escorpio', en: 'Scorpius' },
    lines: [
      ['acrab', 'dschubba'],
      ['dschubba', 'antares'],
      ['antares', 'larawag'],
      ['larawag', 'sargas'],
      ['sargas', 'shaula'],
    ],
  },
];
