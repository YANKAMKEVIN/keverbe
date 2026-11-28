import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Version fichier unique : icône intégrée, sans manifeste ni fichiers annexes. */
function autonome(): Plugin {
  return {
    name: 'keverbe-autonome',
    transformIndexHtml(html) {
      const icone = `data:image/svg+xml;base64,${readFileSync('public/icone.svg').toString('base64')}`;
      return html
        .replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '')
        .replace(/\s*<link rel="manifest"[^>]*>/, '')
        .replace('href="./icone.svg"', `href="${icone}"`);
    },
  };
}

// `--mode single` produit un unique fichier HTML autonome (partage, aperçu hors-ligne).
export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'single' ? false : 'public',
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    target: 'es2020',
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
  },
  // Fichier unique : pas de Web Worker (fichier annexe), dictionnaire préparé sur le fil principal.
  resolve: {
    alias: mode === 'single'
      ? [{ find: /^\.\/usineWorker$/, replacement: fileURLToPath(new URL('./src/ui/usineWorker.single.ts', import.meta.url)) }]
      : [],
  },
  plugins: mode === 'single' ? [viteSingleFile(), autonome()] : [],
}));
