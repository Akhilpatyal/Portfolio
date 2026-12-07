import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // relative base so the build also works when deployed to a sub-path
  base: './',
  plugins: [react(), tailwindcss()],
});
