import type { Options } from 'minisearch';
/** Shared between the build-time indexer and the worker so they can never drift. */
export const SEARCH_OPTIONS: Options = { fields: ['name', 'summary', 'highlights', 'category'], storeFields: ['categoryId'], idField: 'id', searchOptions: { prefix: true, fuzzy: 0.2 } };
