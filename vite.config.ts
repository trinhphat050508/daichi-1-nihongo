import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // Base './' works seamlessly on Vercel, Netlify, AND GitHub Pages subpath
  base: './',
  plugins: [react(), tailwindcss()],
})
