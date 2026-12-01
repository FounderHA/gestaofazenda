import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Versão desta build: o commit publicado (Cloudflare Pages) ou a data/hora.
const VERSAO = (process.env.CF_PAGES_COMMIT_SHA ?? new Date().toISOString().replace(/[-:T.Z]/g, '')).slice(
  0,
  12,
)

/** Gera dist/versao.json, que o app consulta para saber se há versão nova. */
function arquivoDeVersao(): Plugin {
  return {
    name: 'arquivo-de-versao',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'versao.json', source: JSON.stringify({ versao: VERSAO }) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  define: { __VERSAO__: JSON.stringify(VERSAO) },
  build: {
    // Nomes com "." antes do hash (em vez do "-" padrão). A troca, feita em
    // 12/2026, deu endereço novo a todos os arquivos, para que navegadores
    // com uma cópia ruim guardada (HTML no lugar do CSS) baixem tudo de novo.
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name].[hash].js',
        chunkFileNames: 'assets/[name].[hash].js',
        assetFileNames: 'assets/[name].[hash][extname]',
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    arquivoDeVersao(),
    VitePWA({
      registerType: 'autoUpdate',
      // O registro é feito em src/app/atualizacao.ts (procura versão nova e recarrega).
      injectRegister: false,
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'GestãoFazenda',
        short_name: 'GestãoFazenda',
        description: 'Gestão de rebanho, leite, atividades e estoque da fazenda.',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        clientsClaim: true,
        skipWaiting: true,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
    }),
  ],
})
