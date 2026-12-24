import { fileURLToPath } from 'node:url';
/** Images cuites, clip par clip : on ne recuit que ce qu'on retouche. */
export const CACHE = fileURLToPath(new URL('../../node_modules/.cache/chars', import.meta.url));
