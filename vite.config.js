import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' permite publicar na raiz do domínio ou em subpasta (ex.: GitHub Pages)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false },
})
