// Eight works, newest first. Mapping Science is the UC3M master's thesis. The two
// UCL papers carry negative orders so they sit first without renumbering the
// four dossiers already live, which keeps their owner edits untouched.
const text = (es, en) => ({ type: 'text', props: { text: { es, en } } });
const link = (es, en, href) => [{ es, en }, href];
const links = (...items) => ({ type: 'links', props: { items } });
// Text with inline links: each [phrase, href] pair links the first occurrence of
// that phrase in the Spanish and English text respectively.
const linkedText = (es, en, esLinks, enLinks) => {
  const spans = (body, pairs) => pairs.map(([phrase, href]) => {
    const start = body.indexOf(phrase);
    if (start < 0) throw new Error(`Link phrase not found: ${phrase}`);
    return { start, end: start + phrase.length, href };
  });
  return { type: 'text', props: { text: { es, en }, textLinks: { es: spans(es, esLinks), en: spans(en, enLinks) } } };
};

export const RESEARCH_GROUP = { id: 'research', label: { es: 'Investigación', en: 'Research' } };
// The first release accidentally gave the TFM a second dossier. Keep its
// original Mapping Science identity and move the duplicate to recoverable trash.
export const RETIRED_RESEARCH_SLUGS = ['investigacion-tfm'];

export const RESEARCH_ITEMS = {
  'investigacion-trampas': {
    group: RESEARCH_GROUP.id, order: -4,
    kicker: { es: 'Paper', en: 'Paper' },
    when: { es: '2026', en: '2026' }, where: { es: 'Por mi cuenta', en: 'On my own' },
    title: { es: 'La era de la IA que no era', en: 'The AI era that wasn’t' },
    lede: { es: 'Antes de decir que la IA lo ha cambiado todo en la ciencia, conviene mirar cómo lo has medido.', en: 'Before saying AI has changed everything in science, it is worth checking how you measured it.' },
    blocks: [
      text('Después de tanto tiempo jugando con millones de papers, me empezó a mosquear una cosa. Cada vez salen más estudios diciendo que desde ChatGPT la ciencia ha cambiado, y muchos usan datos muy parecidos a los míos. Así que me puse a buscar en qué pasos del análisis te puedes fabricar ese cambio sin querer. Encontré cinco.', 'After so long playing with millions of papers, something started to bug me. More and more studies say science has changed since ChatGPT, and many of them use data very much like mine. So I went looking for the steps in the analysis where you can manufacture that change without meaning to. I found five.'),
      text('Alguna da bastante miedo. En OpenAlex, si te quedas solo con las revistas que han publicado todos los años, un supuesto giro de la ciencia desde 2022 sale justo al revés. En PubMed, la frase típica para decir que algo es un ensayo aleatorizado sube un 67 %, pero los ensayos de verdad siguen igual. Con todo eso monté una especie de test de estrés para pasar cualquier análisis por las cinco trampas antes de publicarlo. Está en arXiv y se puede replicar entero sin conexión, por si alguien quiere pillarme en alguna.', 'Some of them are quite scary. In OpenAlex, if you keep only the journals that have published every year, a supposed shift in science since 2022 comes out the other way round. In PubMed, the usual phrase for saying something is a randomised trial goes up 67%, but actual trials stay flat. With all that I put together a sort of stress test, to run any analysis through the five traps before publishing it. It is on arXiv and can be replicated entirely offline, in case anyone wants to catch me out.'),
      links(link('Leer el paper', 'Read the paper', 'https://arxiv.org/abs/2612.11827'), link('Código y resultados', 'Code and results', 'https://doi.org/10.5281/zenodo.24844258'), link('El otro paper sobre papers', 'The other paper about papers', 'article:investigacion-articulo')),
    ],
  },
  'investigacion-provincias': {
    group: RESEARCH_GROUP.id, order: -3,
    kicker: { es: 'Paper', en: 'Paper' },
    when: { es: '2026', en: '2026' }, where: { es: 'Por mi cuenta', en: 'On my own' },
    title: { es: 'Rayas en el mapa', en: 'Lines on the map' },
    lede: { es: '¿Cruzamos poco entre provincias por culpa de la raya, o la raya se puso donde ya cruzábamos poco?', en: 'Do we rarely cross between provinces because of the line, or was the line drawn where we already rarely crossed?' },
    blocks: [
      text('Muchas fronteras provinciales tienen casi dos siglos, y aun así parece que la gente se mueve menos de un lado a otro de la raya. Quería saber si es la raya la que nos frena o si simplemente se trazó por donde ya nos movíamos poco. Comparé viajes medidos con móviles en España y desplazamientos al trabajo del censo en Francia, siempre a igual tiempo de viaje.', 'Many provincial borders are almost two centuries old, and yet people seem to move less from one side of the line to the other. I wanted to know whether the line holds us back or whether it was simply drawn where we already moved little. I compared trips measured with mobile phones in Spain and census commuting in France, always at equal travel time.'),
      text('Pues por cada 100 viajes dentro de una misma provincia, hay unos 60 que la cruzan. Lo bonito vino con Italia, que ha estrenado provincias en 1995 y 2009: las zonas que luego quedaron separadas ya se movían menos entre sí antes de la raya, y después, de media, algo menos todavía, aunque eso no está tan claro. Vamos, que la raya sigue a la gente más que al revés. Lo he subido a arXiv, está enviado a Regional Studies y los datos están abiertos para quien quiera curiosear.', 'Well, for every 100 trips within the same province, about 60 cross it. The nice part came with Italy, which has created new provinces in 1995 and 2009: the areas that later ended up split already moved less between each other before the line, and afterwards, on average, a little less still, although that part is not so clear. So the line follows people more than the other way round. I have posted it on arXiv, it has been submitted to Regional Studies and the data are open for anyone who wants to have a look.'),
      links(link('Leer el paper', 'Read the paper', 'https://arxiv.org/abs/2612.02010'), link('Código y resultados', 'Code and results', 'https://doi.org/10.5281/zenodo.24587173')),
    ],
  },
  'investigacion-atajos': {
    group: RESEARCH_GROUP.id, order: -2,
    kicker: { es: 'Workshop Paper', en: 'Workshop Paper' },
    when: { es: '2026', en: '2026' }, where: { es: 'University College London', en: 'University College London' },
    title: { es: 'Pistas tramposas', en: 'Misleading clues' },
    lede: { es: 'A AdamW le importa mucho dónde esté la trampa. A SGD le da igual.', en: 'AdamW cares a lot about where the trick is. SGD could not care less.' },
    blocks: [
      linkedText('En la asignatura de Deep Learning del máster en UCL había varias opciones para el proyecto, y de una salió el artículo de las galaxias. Este sale de otra que también exploré. Entrené una red para reconocer números escritos a mano y al lado de cada imagen le puse una pista que casi siempre acertaba. En el examen le cambié la pista, a ver quién se había fiado de ella.', 'In the Deep Learning module of my master’s at UCL there were several options for the project, and one of them became the galaxy paper. This one comes from another I also explored. I trained a network to recognise handwritten digits and next to each image I added a clue that was almost always right. In the exam I swapped the clue, to see who had trusted it.', [['artículo de las galaxias', 'article:investigacion-galaxias']], [['galaxy paper', 'article:investigacion-galaxias']]),
      text('La pista podía ser una esquinita de color o un tinte muy suave por toda la imagen. Con SGD daba exactamente igual, pero con AdamW, uno de los optimizadores más usados, la cosa cambia mucho. Con la esquinita se fía bastante menos que SGD, y con el tinte bastante más. Lo bonito es que se explica con geometría, porque AdamW guarda los pesos en una caja y SGD en una bola. Lo he subido a arXiv y el código está abierto, por si alguien quiere comprobar que no me lo he inventado.', 'The clue could be a little coloured corner or a very faint tint over the whole image. With SGD it made no difference at all, but with AdamW, one of the most widely used optimisers, things change a lot. With the corner it trusts the clue much less than SGD, and with the tint much more. The nice part is that geometry explains it, because AdamW keeps the weights in a box and SGD in a ball. I have posted it on arXiv and the code is open, in case anyone wants to check I did not make it up.'),
      links(link('Leer el paper', 'Read the paper', 'https://arxiv.org/abs/2611.39920'), link('Código y resultados', 'Code and results', 'https://github.com/aleetreny/adamw-shortcut-geometry'), link('El artículo de las galaxias', 'The galaxy paper', 'article:investigacion-galaxias')),
    ],
  },
  'investigacion-galaxias': {
    group: RESEARCH_GROUP.id, order: -1,
    kicker: { es: 'Workshop Paper', en: 'Workshop Paper' },
    when: { es: '2026', en: '2026' }, where: { es: 'University College London', en: 'University College London' },
    title: { es: 'Galaxias del revés', en: 'Upside-down galaxies' },
    lede: { es: 'Si giras una galaxia sigue siendo la misma galaxia. A la red no siempre se lo parecía.', en: 'Turn a galaxy round and it is still the same galaxy. The network did not always agree.' },
    blocks: [
      text('Este artículo sale de la asignatura de Deep Learning del máster en UCL. Hay redes diseñadas para que les dé igual si la imagen está girada o dada la vuelta, algo muy útil con galaxias, porque en el cielo no hay un arriba. Cogí un modelo público de este tipo que clasifica radiogalaxias y me puse a girarlas para ver si de verdad respondía lo mismo. Pues más o menos una de cada diez veces cambiaba de opinión.', 'This paper came out of the Deep Learning module of my master’s at UCL. Some networks are designed so that it makes no difference whether an image is rotated or flipped, which is very handy with galaxies, because there is no up in the sky. I took a public model of this kind that classifies radio galaxies and started rotating them to see whether it really gave the same answer. Well, roughly one time in ten it changed its mind.'),
      text('Encontré dos culpables. Uno estaba en cómo la red junta todo al final para decidir, y el otro era un solo píxel de relleno que rompía la simetría desde el principio. Todo por un píxel. Con un par de cambios la red ya responde lo mismo al girar la galaxia de 90 en 90 grados o al verla en espejo, y además aguanta mejor cuando no está bien centrada. Lo he subido a arXiv y el código está abierto para quien quiera curiosear.', 'I found two culprits. One was in how the network puts everything together at the end to decide, and the other was a single pixel of padding that broke the symmetry from the very start. All because of one pixel. With a couple of changes the network now gives the same answer when the galaxy is turned in steps of 90 degrees or mirrored, and it also copes better when the galaxy is off-centre. I have posted it on arXiv and the code is open for anyone who wants to have a look.'),
      links(link('Leer el paper', 'Read the paper', 'https://arxiv.org/abs/2611.39898'), link('Código y resultados', 'Code and results', 'https://github.com/aleetreny/steerable-galaxy-invariance'), link('El otro que salió de la asignatura', 'The other one from that module', 'article:investigacion-atajos')),
    ],
  },
  'investigacion-articulo': {
    group: RESEARCH_GROUP.id, order: 0,
    kicker: { es: 'Paper', en: 'Paper' },
    when: { es: '2026', en: '2026' }, where: { es: 'University College London', en: 'University College London' },
    title: { es: '¿Cuánto depende el mapa del modelo?', en: 'How much does the map depend on the model?' },
    lede: { es: 'Seguí tirando del hilo del TFM y acabó saliendo un paper.', en: 'I kept following the thread from my master’s thesis and it turned into a paper.' },
    blocks: [
      text('Después de Mapping Science me quedé con una duda: si cambio el modelo de embeddings, ¿cambia también lo que estoy viendo? Probé diez modelos sobre los mismos 500.000 papers. Los mapas generales se parecen bastante, pero al mirar los vecinos de cada artículo la cosa cambia mucho.', 'After Mapping Science I was left wondering: if I change the embedding model, does what I see change too? I tried ten models on the same 500,000 papers. The overall maps look quite similar, but look at each paper’s neighbours and things change a lot.'),
      text('Bueno, la duda dio para bastante y acabé publicándolo en arXiv. Me hace especial ilusión haber llegado hasta aquí. El código y los resultados están abiertos para quien quiera curiosear.', 'Well, that question went quite a long way and I ended up posting it on arXiv. I am particularly excited to have got this far. The code and results are open for anyone who wants to have a look.'),
      links(link('Leer el paper', 'Read the paper', 'https://arxiv.org/abs/2610.16639'), link('Código y resultados', 'Code and results', 'https://doi.org/10.5281/zenodo.22876602'), link('Mapping Science · el TFM', 'Mapping Science · the master’s thesis', 'article:mapping-science')),
    ],
  },
  'mapping-science': {
    id: '4339eddf-208b-5edf-a06d-700019dc03c8',
    group: RESEARCH_GROUP.id, order: 1,
    kicker: { es: 'TFM', en: 'Master’s thesis' },
    when: { es: '2026', en: '2026' }, where: { es: 'Universidad Carlos III de Madrid', en: 'Universidad Carlos III de Madrid' },
    title: { es: 'Mapping Science', en: 'Mapping Science' },
    lede: { es: 'Mi TFM: comparar ciencias mirando la forma de sus nubes de papers.', en: 'My master’s thesis: comparing sciences through the shape of their paper clouds.' },
    blocks: [
      text('Este proyecto es mi TFM de la UC3M. Bueno, pensé que podríamos usar embeddings una vez más para cuantificar lo abstracto: convertir los papers de cada disciplina en una nube de puntos y comparar sus formas. Al final fueron más de 2,3 millones de artículos y unas cuantas pruebas hasta quedarme con ocho medidas.', 'This project is my master’s thesis at UC3M. Well, I thought we could use embeddings once again to quantify the abstract: turn each discipline’s papers into a cloud of points and compare their shapes. In the end it was over 2.3 million papers and quite a few attempts before settling on eight measures.'),
      text('Lo bonito es encontrar ciencias que hablan de cosas completamente distintas y aun así se parecen en forma. Además del código y la memoria, hice una web para pasearse por esas nubes. Tiene un enfoque más artístico que científico, pero se disfruta.', 'The lovely part is finding sciences that study completely different things and still have similar shapes. Besides the code and the thesis, I made a website to wander through those clouds. It is more artistic than scientific, but it is fun.'),
      text('Mi tutora fue María Luz Durbán, catedrática de Estadística en la UC3M. Ya me había encantado cómo daba Modelos de Regresión, relacionando las matemáticas con casos reales. Da gusto aprender de alguien así.', 'My supervisor was María Luz Durbán, Professor of Statistics at UC3M. I had already loved her Regression Models classes, connecting the maths with real cases. It is a pleasure to learn from someone like that.'),
      links(link('Leer el TFM', 'Read the thesis', 'https://aleetreny.github.io/trabajos-academicos/TFM-UC3M.pdf'), ['GitHub', 'https://github.com/aleetreny/Mapping-Science'], link('Pasearse por el mapa', 'Wander through the map', 'https://aleetreny.github.io/Mapping-Science/'), link('El paper que vino después', 'The paper that followed', 'article:investigacion-articulo'), ['María Luz Durbán', 'https://researchportal.uc3m.es/display/inv18373']),
      { id: '0dcf739c-fdd9-4769-b3a2-801493de9e98', type: 'image', props: { alt: { es: 'Nube de publicaciones de Farmacología, Toxicología y Farmacia', en: 'Publication cloud for Pharmacology, Toxicology and Pharmaceutics' }, url: 'https://br-blue-dawn-ay0e37ed.storage.c-5.us-east-2.aws.neon.tech/portfolio-assets/d245e522-0791-420d-9454-04e3f0e7e34e/0115a4ca-9980-44dd-96c1-51db542c4bae-field__30__pharmacology_toxicology_and_pharmaceutics.png', caption: { es: 'Una de las nubes de Mapping Science.', en: 'One of the Mapping Science clouds.' } } },
    ],
  },
  'investigacion-ade': {
    group: RESEARCH_GROUP.id, order: 2,
    kicker: { es: 'TFG', en: 'Undergraduate thesis' },
    when: { es: '2025', en: '2025' }, where: { es: 'Universidad de Málaga', en: 'University of Málaga' },
    title: { es: 'Trabajar y seguir siendo pobre', en: 'Working and still being poor' },
    lede: { es: 'Tener trabajo no siempre te saca de la pobreza.', en: 'Having a job does not always get you out of poverty.' },
    blocks: [
      text('Este fue mi TFG de ADE, con Nacho también, lo tengo hasta en la sopa. Miramos la pobreza laboral en España usando la Encuesta de Condiciones de Vida de 2024. Nos salía que un 11,3 % de las personas ocupadas vivía bajo el umbral de pobreza. Lo de encontrar trabajo y tenerlo todo resuelto, pues no siempre.', 'This was my Business undergraduate thesis, with Nacho again, I just can’t get rid of him. We looked at in-work poverty in Spain using the 2024 Living Conditions Survey. We found that 11.3% of employed people lived below the poverty threshold. So finding a job and having everything sorted, well, not always.'),
      text('Probamos regresiones logísticas y distintas formas de elegir las variables. Además del sueldo, importaba mucho qué pasaba en casa: cuántos trabajan, cuántos dependen de ellos... Son asociaciones, pero ayudan a ver por qué mirar solo el contrato se queda corto.', 'We tried logistic regressions and different ways of choosing the variables. Besides wages, what happened at home mattered a lot: how many people work, how many depend on them... These are associations, but they help explain why looking only at the contract is not enough.'),
      text('Contamos con Elena Bárcena, catedrática de Economía Aplicada en la UMA y experta en pobreza y desigualdad. Poder trabajar este tema con alguien que lo conoce tan de cerca fue un lujo. Y a día de hoy se ha convertido en una amiga y mentora.', 'We had support from Elena Bárcena, Professor of Applied Economics at UMA and an expert on poverty and inequality. Getting to work on this with someone who knows the subject so closely was a real privilege. And these days she has become a friend and a mentor.'),
      links(link('Leer el TFG', 'Read the thesis', 'https://aleetreny.github.io/trabajos-academicos/TFG-ADE.pdf'), ['Elena Bárcena', 'https://www.uma.es/departamento-de-estadistica-y-econometria/info/78808/elena-barcena-martin/']),
    ],
  },
  'investigacion-economia': {
    group: RESEARCH_GROUP.id, order: 3,
    kicker: { es: 'TFG', en: 'Undergraduate thesis' },
    when: { es: '2025', en: '2025' }, where: { es: 'Universidad de Málaga', en: 'University of Málaga' },
    title: { es: 'IA, automatización y sector público', en: 'AI, automation and the public sector' },
    lede: { es: 'Si las máquinas trabajan más, qué hacemos con los impuestos y el empleo?', en: 'If machines do more of the work, what happens to taxes and jobs?' },
    blocks: [
      text('Para el TFG de Economía, Nacho y yo nos metimos en un tema que me sigue interesando mucho: qué pasa con el empleo, la desigualdad y las cuentas públicas cuando automatizamos cada vez más cosas.', 'For our Economics undergraduate thesis, Nacho and I got into a subject I am still very interested in: what happens to jobs, inequality and public finances as we automate more and more things.'),
      text('Básicamente fue una revisión de literatura y de propuestas, desde poner impuestos a los robots hasta la renta básica. Fuera de cámaras deliramos un poco sobre cómo funcionaría una sociedad donde todo trabajo lo hace mejor una IA, cómo retribuimos a las personas, cómo funciona el mérito y dónde se encuentra el propósito. Pasarse todo el día leyendo puede estar bien para una semanita, pero hasta el más vago acaba queriendo trabajar. ', 'Basically it was a review of the literature and of policy proposals, from taxing robots to a basic income. Off camera we let our imaginations run a bit wild about how a society would work if AI did every job better, how we would pay people, how merit would work and where purpose would come from. Spending all day reading can be nice for a week or so, but even the laziest of us ends up wanting to work.'),
      text('Nos tutorizó José Manuel Domínguez, catedrático de Hacienda Pública en la UMA y presidente de la Fundación Unicaja. Sabe una barbaridad de estos temas; fue una suerte poder aprender de él.', 'Our supervisor was José Manuel Domínguez, Professor of Public Finance at UMA and President of Fundación Unicaja. He knows an enormous amount about these subjects; we were lucky to learn from him.'),
      links(link('Leer el TFG', 'Read the thesis', 'https://aleetreny.github.io/trabajos-academicos/TFG-Economia.pdf'), ['José Manuel Domínguez', 'https://www.fundacionunicaja.com/event/presentacion-del-libro-enrique-fuentes-quintana-1924-2007-in-memoriam-en-el-centenario-de-su-nacimiento-de-la-academia-de-ciencias-sociales-y-medio-ambiente-de-andalucia/']),
    ],
  },
};
