import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Vercel deploys at domain root '/'; Electron desktop packages load via relative './'
export default defineConfig({
  base: process.env.VERCEL ? '/' : './',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true
  }
});
