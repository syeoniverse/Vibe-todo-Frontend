import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/todos': {
        // Use IPv4 loopback to avoid ::1 binding issues on Windows
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
    },
  },
})
