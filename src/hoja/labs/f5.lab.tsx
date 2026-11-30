import { useState } from 'react';
import type { Lang } from '../i18n';
import App from '../shell/App';
import type { Scene } from '../shell/scene';

function IntegrationChecks({ scene, lang, go }: { scene: Scene; lang: Lang; go: (route: string) => void }) {
  const [slow, setSlow] = useState(false);
  const es = lang === 'es';
  return (
    <details className="engine-controls">
      <summary>{es ? 'Pruebas de integración' : 'Integration workbench'}</summary>
      <div className="engine-control-body">
        <div className="engine-presets">
          <button className="hoja-control" type="button" onClick={() => go('/B2/siemens')}>{es ? 'Dossier largo' : 'Long dossier'}</button>
          <button className="hoja-control" type="button" onClick={() => go('/D4')}>{es ? 'Última parada' : 'Last stop'}</button>
          <button className="hoja-control" type="button" onClick={() => go('/mesa')}>{es ? 'Mesa completa' : 'Whole table'}</button>
        </div>
        <div className="engine-presets">
          <button className="hoja-control" type="button" aria-pressed={slow} onClick={() => {
            scene.setTimeScale(slow ? 1 : 0.22);
            setSlow(!slow);
          }}>{es ? 'Pliegues a cámara lenta' : 'Slow-motion folds'}</button>
          <button className="hoja-control" type="button" onClick={() => {
            setSlow(false);
            scene.setTimeScale(1);
            scene.resetMetrics();
          }}>{es ? 'Reiniciar medición' : 'Reset timings'}</button>
        </div>
      </div>
    </details>
  );
}

export default function F5Lab() {
  return <App lab="f5" Controls={IntegrationChecks} />;
}
