// Backend calls plus a small shared store, so the Quick Access panel and the
// full page show the same numbers and refresh together after a sync.

import { call } from '@decky/api';
import { useEffect, useReducer } from 'react';

export interface SyncStatus {
  connected: boolean;
  login: string;
  gist_id: string;
  gist_url: string;
  last_sync: number;
  error: string;
  busy: boolean;
}

export interface GameMeta {
  key: string;
  label: string;
  short: string;
  total: number;
  owned: number;
  latest: string;
  latestTitle: string;
  latestTotal: number;
  latestOwned: number;
  seasons: string[];
  /** The data columns of the desktop table, in its order. */
  headers: string[];
  tags: string[];
  filters: {
    makes: string[];
    types: string[];
    countries: string[];
    collections: string[];
    addons: string[];
    classes: string[];
    years: number[];
  };
}

export interface Meta {
  games: GameMeta[];
  version: number;
  sync: SyncStatus;
}

export interface CarRow {
  id: string;
  make: string;
  name: string;
  type: string;
  cls: string;
  pi: number | null;
  country: string;
  coll: string;
  addon: string;
  added: string;
  addedTitle: string;
  new: boolean;
  owned: boolean;
  tags: string[];
  /** Every data column (header -> text), as the desktop table shows it. */
  cols: Record<string, string>;
}

export interface CarsResult {
  ok: boolean;
  count: number;
  total: number;
  owned: number;
  rows: CarRow[];
  version: number;
  error?: string;
}

export interface SyncResult {
  ok: boolean;
  error?: string;
  sync: SyncStatus;
}

let meta: Meta | null = null;
let metaError = '';
const listeners = new Set<() => void>();

function publish(next: Meta): void {
  meta = next;
  listeners.forEach((l) => l());
}

export function useMeta(): Meta | null {
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    listeners.add(rerender);
    return () => {
      listeners.delete(rerender);
    };
  }, []);
  return meta;
}

export const getMeta = (): Meta | null => meta;
/** Why the last refresh failed (shown instead of an endless spinner). */
export const getMetaError = (): string => metaError;

export async function refreshMeta(): Promise<Meta> {
  try {
    const m = await call<[], Meta>('get_meta');
    metaError = '';
    publish(m);
    return m;
  } catch (e: any) {
    metaError = String(e?.message ?? e ?? 'error');
    listeners.forEach((l) => l());
    throw e;
  }
}

export function getCars(
  game: string,
  query: string,
  show: string,
  adv: Record<string, string>,
  sort: string,
  limit: number,
  reverse = false,
): Promise<CarsResult> {
  return call<[string, string, string, Record<string, string>, string, number, boolean], CarsResult>(
    'get_cars', game, query, show, adv, sort, limit, reverse,
  );
}

export async function setTags(game: string, ids: string[], add: string[], remove: string[]): Promise<void> {
  await call<[string, string[], string[], string[]], { ok: boolean }>('set_tags', game, ids, add, remove);
  await refreshMeta();
}

export async function setOwned(game: string, ids: string[], owned: boolean): Promise<void> {
  await call<[string, string[], boolean], { ok: boolean }>('set_owned', game, ids, owned);
  await refreshMeta();
}

export const getVersion = (): Promise<number> => call<[], number>('get_version');

async function syncCall(route: string, ...args: any[]): Promise<SyncResult> {
  const res = await call<any[], SyncResult>(route, ...args);
  await refreshMeta();
  return res;
}

export const syncNow = () => syncCall('sync_now');
export const syncConnect = (token: string) => syncCall('sync_connect', token);
export const syncDisconnect = () => syncCall('sync_disconnect');
export const pairDesktop = (host: string, code: string) => syncCall('pair_desktop', host, code);
export const findDesktop = () => call<[], { ok: boolean; hosts: string[]; port: number }>('find_desktop');
