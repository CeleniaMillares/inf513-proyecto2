import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'  // Agregar esta línea

export default defineConfig({
  plugins: [react(), tailwindcss()],  // Agregar tailwindcss() aquí
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
})