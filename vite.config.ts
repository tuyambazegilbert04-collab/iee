import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  plugins: [react(), {
    name: 'development-code-build-guard',
    apply: 'build',
    // import.meta.env.DEV follows NODE_ENV, so a build host exporting NODE_ENV=development would ship src/dev. Fail instead.
    generateBundle(_options, bundle) {
      const leaked = Object.values(bundle).flatMap(item => item.type === 'chunk' ? Object.keys(item.modules) : []).filter(id => id.includes('/src/dev/'))
      if (leaked.length) this.error(`Development-only code reached a build (check NODE_ENV): ${leaked.join(', ')}`)
    },
  }],
})
