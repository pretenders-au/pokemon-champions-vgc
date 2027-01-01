import { createRequire } from 'module'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// @smogon/calc carries ten generations and builds them all at start; the app asks for two, Champions
// (0) and Scarlet/Violet (9). The build writes those two out as they end up, and leaves the rest empty.
const twoGenerations: Plugin = {
  name: 'two-generations',
  apply: 'build',
  enforce: 'pre',
  transform(code, id) {
    const file = id.match(/@smogon\/calc\/dist\/data\/(species|moves)\.js$/)
    if (!file) return
    const name = file[1].toUpperCase()
    const tables: object[] = createRequire(import.meta.url)(id)[name]
    const [start, end] = [code.indexOf('var RBY = {'), code.indexOf(`exports.${name} = [`)]
    if (start < 0 || end < start) this.error(`${id} is laid out differently now`)
    return code.slice(0, start)
      + `exports.${name} = ${JSON.stringify(tables.map((table, gen) => (gen === 0 || gen === 9 ? table : {})))};`
      + code.slice(code.indexOf(';', end) + 1)
  },
}

// https://vitejs.dev/config/
// Native (Capacitor) build uses base '/' since the Android WebView serves dist
// from https://localhost/; Vercel serves from the domain root (VERCEL=1 is set
// by its build env); the GitHub Pages web build keeps the project base.
export default defineConfig(({ mode }) => ({
  base: mode === 'capacitor' || process.env.VERCEL ? '/' : '/pokemon-champions-vgc/',
  // Honor the harness-assigned port (Vite ignores PORT natively)
  server: process.env.PORT ? { port: Number(process.env.PORT), strictPort: true } : undefined,
  plugins: [
    react(),
    tailwindcss(),
    twoGenerations,
  ],
  // onnxruntime-web loads its WASM runtime via a runtime dynamic import; Vite's
  // dep pre-bundler rewrites that import (adds ?import) and breaks it. Exclude it
  // so ORT is served as native ESM and fetches /ort/* assets directly.
  optimizeDeps: {
    exclude: ['onnxruntime-web'],
  },
  // Fonts stay files: inlined, every alphabet's small subset would be part of the first download.
  build: {
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@icons': path.resolve(__dirname, './src/assets/icons'),
    },
  },
}))
