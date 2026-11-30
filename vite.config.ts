import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    proxy: {
      '/api/anm': {
        target: 'https://www.meteoromania.ro',
        changeOrigin: true,
        rewrite: () => '/wp-json/meteoapi/v2/starea-vremii',
      },
    },
  },
})
