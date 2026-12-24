import { defineConfig } from 'vite';
// base relative : le jeu doit marcher depuis n'importe quel dossier, un lien web ou une app de bureau
export default defineConfig({ base: './', build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 4000 } });
