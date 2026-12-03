import { withStore } from './store.js';
import { ingestWithStore } from './pipeline.js';

export async function ingest({ directory, ...options } = {}) {
  if (!directory) throw new Error('An explicit local staging directory is required');
  return withStore(directory, (store) => ingestWithStore(store, options));
}
