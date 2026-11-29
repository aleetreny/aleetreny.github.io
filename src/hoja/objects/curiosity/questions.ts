// Open bilingual questions for the thermal-paper curiosity dispenser.
// Keeps all twelve questions shipped on the original board verbatim, plus four
// additions in the same voice. Zero trivia, zero invented facts about the owner.

import type { Bi } from '../../i18n';

export type CuriosityPrompt = {
  id: string;
  code: string;
  prompt: Bi;
};

export const CURIOSITY_PROMPTS: readonly CuriosityPrompt[] = [
  {
    id: 'q-copy',
    code: '01',
    prompt: {
      es: '¿Una copia perfecta de tu cerebro seguiría siendo tú?',
      en: 'Would a perfect copy of your brain still be you?',
    },
  },
  {
    id: 'q-time',
    code: '02',
    prompt: {
      es: '¿Existe una unidad mínima de tiempo?',
      en: 'Is there a smallest possible unit of time?',
    },
  },
  {
    id: 'q-rational',
    code: '03',
    prompt: {
      es: '¿Puede una sociedad ser completamente racional?',
      en: 'Could a society be entirely rational?',
    },
  },
  {
    id: 'q-choice',
    code: '04',
    prompt: {
      es: '¿Cuánto de una decisión es realmente tuyo?',
      en: 'How much of a decision is actually yours?',
    },
  },
  {
    id: 'q-memory',
    code: '05',
    prompt: {
      es: '¿Podría existir inteligencia sin memoria?',
      en: 'Could there be intelligence without memory?',
    },
  },
  {
    id: 'q-sim',
    code: '06',
    prompt: {
      es: '¿Qué observación demostraría que vivimos en una simulación?',
      en: 'What observation would show that we live in a simulation?',
    },
  },
  {
    id: 'q-number',
    code: '07',
    prompt: {
      es: '¿Se descubren los números o se inventan?',
      en: 'Are numbers discovered or invented?',
    },
  },
  {
    id: 'q-forget',
    code: '08',
    prompt: {
      es: '¿Qué se pierde cuando una lengua deja de hablarse?',
      en: 'What is lost when a language stops being spoken?',
    },
  },
  {
    id: 'q-random',
    code: '09',
    prompt: {
      es: '¿Existe algo verdaderamente aleatorio?',
      en: 'Is anything truly random?',
    },
  },
  {
    id: 'q-model',
    code: '10',
    prompt: {
      es: '¿Puede un modelo entender algo que no puede predecir?',
      en: 'Can a model understand something it cannot predict?',
    },
  },
  {
    id: 'q-pain',
    code: '11',
    prompt: {
      es: '¿Sabrías si nunca hubieras sido consciente?',
      en: 'Would you know if you had never been conscious?',
    },
  },
  {
    id: 'q-future',
    code: '12',
    prompt: {
      es: '¿Le debemos algo a la gente que aún no existe?',
      en: 'Do we owe anything to people who do not exist yet?',
    },
  },
  {
    id: 'q-useful',
    code: '13',
    prompt: {
      es: '¿Qué pregunta sería más útil que una respuesta definitiva?',
      en: 'What question would be more useful than a final answer?',
    },
  },
  {
    id: 'q-instrument',
    code: '14',
    prompt: {
      es: '¿Dónde termina un instrumento y empieza lo que mide?',
      en: 'Where does an instrument end and what it measures begin?',
    },
  },
  {
    id: 'q-map',
    code: '15',
    prompt: {
      es: '¿Puede un mapa ser tan fiel que deje de servir?',
      en: 'Can a map be so faithful that it stops being useful?',
    },
  },
  {
    id: 'q-look',
    code: '16',
    prompt: {
      es: '¿Qué cambia primero: el lenguaje o la forma de mirar?',
      en: 'Which changes first: language, or the way we look?',
    },
  },
];
