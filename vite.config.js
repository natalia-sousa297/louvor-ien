import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relativa: funciona em qualquer endereço (GitHub Pages, Netlify, domínio próprio)
export default defineConfig({ base: './', plugins: [react()] });
