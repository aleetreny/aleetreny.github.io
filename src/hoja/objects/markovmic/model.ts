// Exact n-gram Markov chain language generator (order k = 1 or k = 2) with
// temperature-scaled sampling P_T(w) ∝ P(w)^(1/T), trained on bilingual
// «Un Poco Absurdo»-style philosophy / physics / AI / Málaga aphorisms.

import type { Lang } from '../../i18n';

export type MarkovOrder = 1 | 2;
export type TemperaturePreset = 0.4 | 1.0 | 2.2;

export type Candidate = {
  word: string;
  prob: number; // temperature-adjusted probability (sum = 1)
};

export type MarkovStep = {
  context: string;
  word: string;
  candidates: Candidate[]; // top 4 candidates sorted descending
  chosenIndex: number;
  entropy: number; // Shannon entropy in bits
};

export type GeneratedQuote = {
  words: string[];
  steps: MarkovStep[];
  sentence: string;
};

const START = '<S>';
const END = '<E>';

// Interlocking corpus with rich overlapping 1-grams and 2-grams so both k=1 and
// k=2 branch genuinely across ideas from Alejandro's podcast «Un Poco Absurdo».
export const CORPUS: Record<Lang, readonly string[]> = {
  es: [
    'el universo no tiene guion solo improvisa con datos',
    'el universo es un algoritmo que aprendió a dudar',
    'el universo siempre esconde caos detrás de cada norma',
    'el universo parece absurdo cuando miras demasiado de cerca',
    'la conciencia puede ser un error que funciona bien',
    'la conciencia nace cuando un modelo se observa solo',
    'la conciencia improvisa historias para explicar el azar diario',
    'el tiempo no corre igual en un ascensor lleno',
    'el tiempo siempre acelera cuando tienes buena conversación cerca',
    'el tiempo es solo entropía con un buen marketing',
    'el azar parece destino cuando miras hacia atrás hoy',
    'el azar siempre gana al plan más perfecto posible',
    'el azar es la excusa favorita de la estadística',
    'un algoritmo puede predecir casi todo menos el humor',
    'un algoritmo no duda pero tampoco disfruta el café',
    'un algoritmo aprende rápido cuando nadie mira los datos',
    'los datos siempre hablan claro si escuchas sin prisa',
    'los datos nunca mienten pero eligen qué parte contar',
    'los datos en un ascensor aburren menos que el clima',
    'una máquina puede rimar ideas sin entender un chiste',
    'una máquina siempre busca orden donde solo hay ruido',
    'la realidad parece sólida hasta que preguntas por qué',
    'la realidad es solo una simulación con bajo presupuesto',
    'la realidad cambia bastante después de pensar diez minutos',
    'el futuro siempre llega antes que nuestras mejores leyes',
    'el futuro no tiene guion ni botón de pausa',
    'pensar en voz alta arregla ideas medio absurdas siempre',
    'pensar demasiado convierte cualquier café en un dilema cósmico',
    'la estadística explica casi todo menos por qué llueve hoy',
    'la estadística convierte el ruido en mapas bastante útiles',
    'cada conversación en un ascensor merece un poco más caos',
    'improvisar sin guion es el método favorito del universo',
  ],
  en: [
    'the universe has no script it improvises with data',
    'the universe is an algorithm that learned to doubt',
    'the universe always hides chaos behind every neat rule',
    'the universe looks absurd when you zoom too close',
    'consciousness might be a bug that works quite well',
    'consciousness begins when a model watches itself think',
    'consciousness improvises stories to explain pure daily chance',
    'time never moves evenly inside a crowded lift',
    'time always speeds up when good ideas collide',
    'time is just entropy with remarkably clever branding',
    'randomness looks like destiny when viewed in reverse',
    'randomness always beats the cleanest plan on paper',
    'randomness is the favourite excuse of modern statistics',
    'an algorithm can predict almost anything except good humour',
    'an algorithm never hesitates yet never enjoys morning coffee',
    'an algorithm learns quickly when nobody checks the noise',
    'the data always speaks clearly if you listen closely',
    'the data never lies yet chooses which slice shows',
    'the data in a lift beats talking about weather',
    'a machine can remix ideas without getting the joke',
    'a machine always hunts order where only noise lives',
    'reality looks solid until you ask why twice',
    'reality is just a simulation on a modest budget',
    'reality shifts fast after ten minutes of honest doubt',
    'the future always arrives before our neatest theories do',
    'the future has no script and no pause button',
    'thinking out loud rescues half absurd ideas every time',
    'thinking too long turns plain coffee into cosmic philosophy',
    'statistics explains almost anything except why buses bunch up',
    'statistics turns raw noise into surprisingly useful maps',
    'every chat inside a lift deserves slightly more chaos',
    'improvising without a script is how the universe works',
  ],
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type TransitionMap = Map<string, Map<string, number>>;

export function buildChain(lines: readonly string[], order: MarkovOrder): TransitionMap {
  const counts: TransitionMap = new Map();
  for (const line of lines) {
    const tokens = line.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const seq = [...Array(order).fill(START), ...tokens, END];
    for (let i = order; i < seq.length; i++) {
      const ctx = seq.slice(i - order, i).join(' ');
      const next = seq[i];
      let bucket = counts.get(ctx);
      if (!bucket) {
        bucket = new Map();
        counts.set(ctx, bucket);
      }
      bucket.set(next, (bucket.get(next) ?? 0) + 1);
    }
  }
  return counts;
}

export function applyTemperature(bucket: Map<string, number>, temperature: number): Candidate[] {
  const T = Math.max(0.15, Math.min(4.0, temperature));
  const entries = [...bucket.entries()];
  const total = entries.reduce((sum, [, c]) => sum + c, 0);
  if (total <= 0) return [];

  const invT = 1 / T;
  const weighted = entries.map(([word, count]) => ({
    word,
    w: Math.pow(count / total, invT),
  }));
  const wSum = weighted.reduce((s, item) => s + item.w, 0);
  return weighted
    .map(({ word, w }) => ({ word, prob: w / wSum }))
    .sort((a, b) => b.prob - a.prob || a.word.localeCompare(b.word));
}

export function shannonEntropy(candidates: readonly Candidate[]): number {
  let h = 0;
  for (const c of candidates) {
    if (c.prob > 1e-12) h -= c.prob * Math.log2(c.prob);
  }
  return h;
}

const CHAIN_CACHE = new Map<string, TransitionMap>();

export function getChain(lang: Lang, order: MarkovOrder): TransitionMap {
  const key = `${lang}:${order}`;
  let chain = CHAIN_CACHE.get(key);
  if (!chain) {
    chain = buildChain(CORPUS[lang], order);
    CHAIN_CACHE.set(key, chain);
  }
  return chain;
}

function formatSentence(words: readonly string[]): string {
  if (words.length === 0) return '';
  const joined = words.join(' ');
  return joined.charAt(0).toUpperCase() + joined.slice(1) + '.';
}

export function generateQuote(
  lang: Lang,
  order: MarkovOrder,
  temperature: number,
  seed: number,
): GeneratedQuote {
  const chain = getChain(lang, order);
  const fallback1 = getChain(lang, 1);
  const rand = mulberry32(seed);

  const history: string[] = Array(order).fill(START);
  const words: string[] = [];
  const steps: MarkovStep[] = [];
  const maxWords = 12;

  for (let stepIdx = 0; stepIdx < maxWords; stepIdx++) {
    const ctxKey = history.slice(-order).join(' ');
    let bucket = chain.get(ctxKey);
    let displayCtx = history
      .slice(-order)
      .filter((t) => t !== START)
      .join(' ');

    if (!bucket || bucket.size === 0) {
      // Graceful back-off to order-1 on last word
      const lastWord = history[history.length - 1] ?? START;
      bucket = fallback1.get(lastWord) ?? fallback1.get(START);
      displayCtx = lastWord === START ? 'START' : lastWord;
    }
    if (!bucket || bucket.size === 0) break;

    // Avoid prematurely stopping before 5 words when alternatives exist
    let effectiveBucket = bucket;
    if (words.length < 5 && bucket.size > 1 && bucket.has(END)) {
      effectiveBucket = new Map([...bucket.entries()].filter(([w]) => w !== END));
    }

    const fullDist = applyTemperature(effectiveBucket, temperature);
    if (fullDist.length === 0) break;

    const r = rand();
    let acc = 0;
    let pickIdx = fullDist.length - 1;
    for (let i = 0; i < fullDist.length; i++) {
      acc += fullDist[i].prob;
      if (r <= acc) {
        pickIdx = i;
        break;
      }
    }
    const picked = fullDist[pickIdx];
    if (picked.word === END) break;

    // Build top-4 visual fan (guaranteeing the picked option is visible)
    const top4 = fullDist.slice(0, 4);
    let shownIdx = top4.findIndex((c) => c.word === picked.word);
    if (shownIdx < 0) {
      top4[3] = picked;
      shownIdx = 3;
    }

    steps.push({
      context: displayCtx || 'START',
      word: picked.word,
      candidates: top4.map((c) => ({ word: c.word === END ? '■' : c.word, prob: c.prob })),
      chosenIndex: shownIdx,
      entropy: shannonEntropy(fullDist),
    });

    words.push(picked.word);
    history.push(picked.word);
  }

  return {
    words,
    steps,
    sentence: formatSentence(words),
  };
}
