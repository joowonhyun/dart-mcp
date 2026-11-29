import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  server: {
    // 개발 중에는 pnpm web(3000)이 API를 맡는다.
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
});
