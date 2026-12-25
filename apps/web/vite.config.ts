import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  esbuild: mode === 'production' ? { drop: ['console', 'debugger'] } : undefined,
  server: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: ['localhost', '127.0.0.1'],
    proxy: {
      // 통신 서버(Nest, 3000)는 알림/소켓/SMS — /api 보다 먼저 매칭되어야 함
      '/api/notifications': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true,
        changeOrigin: true,
        secure: false,
      },
      '/sms': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
      // 백엔드(Spring, 8080)는 /api/** 등 일반 REST
      '/api': {
        target: 'http://localhost:80',
        changeOrigin: true,
        secure: false,
      },
      '/oauth2': {
        target: 'http://localhost:80',
        changeOrigin: true,
        secure: false,
      },
      '/login': {
        target: 'http://localhost:80',
        changeOrigin: true,
        secure: false,
      },
      '/test': {
        target: 'http://localhost:80',
        changeOrigin: true,
        secure: false,
      },
    }
  },
  build: {
    chunkSizeWarningLimit: 1000
  }
}))
