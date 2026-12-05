import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { asistenteTieneIA, createAsistenteHandler } from './server/asistente-handler.ts'

// Assistant prototype: answers /api/asistente inside the dev server, with the
// Claude key from .env.local (never sent to the browser).
function asistente(): Plugin {
  return {
    name: 'po-asistente',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      const handle = createAsistenteHandler(env)
      server.middlewares.use('/api/asistente', (req, res, next) => {
        // GET /api/asistente/estado: is there a Claude key? (else local mode)
        if (req.method === 'GET' && req.url?.startsWith('/estado')) {
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ ia: asistenteTieneIA(env) }))
          return
        }
        if (req.method !== 'POST') return next()
        handle(req, res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss(), asistente()],
  build: { chunkSizeWarningLimit: 600 },
  server: {
    allowedHosts: ['perchromic-karlee-aggregative.ngrok-free.dev'],
  },
})
