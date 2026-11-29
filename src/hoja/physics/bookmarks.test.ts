import { afterEach, expect, it, vi } from 'vitest';
import { listBookmarks, loadFolds, saveFolds, type Bookmark } from './bookmarks';

const key = (id: string) => 'hoja.dog-ear.v1.' + id;
const bookmark: Bookmark = { faceId: 'A1', corner: 'top-left', target: { x: 36, y: 37 } };
const creases = { 'top-left': { folds: 1, target: bookmark.target } };

afterEach(() => vi.unstubAllGlobals());

it('persists a face independently and returns only bookmarks in the index', () => {
  const store = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: { getItem: (k: string) => store.get(k), setItem: (k: string, v: string) => store.set(k, v) },
  });
  saveFolds('A1', { bookmark, creases });
  expect(loadFolds('A1')).toEqual({ bookmark, creases });
  expect(loadFolds('A2')).toEqual({ bookmark: null, creases: {} });
  expect(listBookmarks()).toEqual([bookmark]);
  saveFolds('A1', { bookmark: null, creases });
  expect(listBookmarks()).toEqual([]);
  expect(loadFolds('A1')).toEqual({ bookmark: null, creases });
});

it('tolerates invalid persisted JSON and malformed records', () => {
  const store = new Map([
    [key('A1'), '{'],
    [key('A2'), JSON.stringify({ bookmark: { corner: 'center', target: { x: '25', y: 0 } },
      creases: { 'top-left': { target: { x: 10, y: 10 }, folds: -1 } } })],
  ]);
  vi.stubGlobal('window', { localStorage: { getItem: (k: string) => store.get(k) } });
  expect(listBookmarks()).toEqual([]);
  expect(loadFolds('A2')).toEqual({ bookmark: null, creases: {} });
});

it('keeps the fold in the session even if storage reads and writes throw', () => {
  vi.stubGlobal('window', {
    get localStorage() { throw new DOMException('Storage denied', 'SecurityError'); },
  });
  saveFolds('A1', { bookmark, creases });
  expect(listBookmarks()).toEqual([bookmark]);
  saveFolds('A1', { bookmark: null, creases: {} });
});
