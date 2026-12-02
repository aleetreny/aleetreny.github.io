import { buildWorldDrawing } from './worldDrawing';

void buildWorldDrawing().then(
  (drawing) => self.postMessage({ drawing }),
  (error: unknown) => self.postMessage({ error: String(error) }),
);
