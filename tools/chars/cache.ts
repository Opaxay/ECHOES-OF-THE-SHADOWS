import { fileURLToPath } from 'node:url';
/** Images cuites, clip par clip : on ne recuit que ce qu'on retouche. `CUISSON` : un autre dossier que celui de tout le monde. */
export const CACHE = process.env.CUISSON ?? fileURLToPath(new URL('../../node_modules/.cache/chars', import.meta.url));
