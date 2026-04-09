import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: true,
    proxy: {
      '/dataset': 'http://localhost:5032',
      '/request/': 'http://localhost:5032',
      '/transaction': 'http://localhost:5032',
      '/user': 'http://localhost:5032',
      '/consent': 'http://localhost:5032',
      '/api/statechannel': 'http://localhost:5032',
      '/hubs': {
        target: 'http://localhost:5032',
        ws: true,
      },
    },
  },
})
