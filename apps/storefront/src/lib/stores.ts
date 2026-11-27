import { atom, map } from 'nanostores';

/** Storefront UI state only. Server state lives in static HTML, so no query layer is needed here. */
export const $moreOpen = atom(false);
export const $searchOpen = atom(false);
export const $online = atom(typeof navigator === 'undefined' ? true : navigator.onLine);
export const $shop = map<{ category: string; query: string }>({ category: 'all', query: '' });
