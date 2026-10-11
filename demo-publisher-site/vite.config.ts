import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Fixed, not auto-assigned -- the backend's CORS allow-list targets this
  // exact origin (see adpulse-backend's application.yml).
  server: {
    port: 5174,
    strictPort: true,
  },
})
