import { useCallback, useSyncExternalStore } from 'react';
import type { TableApi } from '../../table/types';

export function useObjectLight(table: TableApi) {
  const subscribe = useCallback((change: () => void) => table.on('light', change), [table]);
  return useSyncExternalStore(subscribe, () => table.light) === 'uv';
}
