declare module 'virtual:hoja-entries-lite' {
  import type { StoredPortfolioEntry } from '../../../types/content';
  const entries: StoredPortfolioEntry[];
  export default entries;
}

declare module 'virtual:hoja-entries-bodies' {
  import type { ContentBlock } from '../../../types/content';
  const bodies: Record<string, ContentBlock[]>;
  export default bodies;
}

declare module 'virtual:hoja-settings-core' {
  const settings: Record<string, unknown>;
  export default settings;
}

declare module 'virtual:hoja-settings-passport' {
  const passport: unknown[];
  export default passport;
}
