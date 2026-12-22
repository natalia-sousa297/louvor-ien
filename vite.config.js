import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** Gera o sw.js com a lista de arquivos que o celular guarda para abrir sem internet. */
const offline = () => ({
  name: 'offline',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    // Partes do jsPDF que o app não usa e alfabetos que não precisamos.
    const skip = /html2canvas|purify|index\.es|cyrillic|greek|vietnamese|math|symbols|hebrew/;
    const files = [
      './',
      ...Object.keys(bundle).filter((f) => f.startsWith('assets/') && !skip.test(f)).map((f) => `./${f}`),
      ...readdirSync('public').map((f) => `./${f}`),
    ].sort();
    const version = createHash('sha256')
      .update(JSON.stringify(files) + readFileSync('index.html') + readFileSync('sw.template.js'))
      .digest('hex').slice(0, 12);
    const source = readFileSync('sw.template.js', 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source });
  },
});

// base relativa: funciona em qualquer endereço (GitHub Pages, Netlify, domínio próprio)
export default defineConfig({ base: './', plugins: [react(), offline()] });
