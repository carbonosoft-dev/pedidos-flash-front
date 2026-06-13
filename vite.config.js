import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

// Rutas a los certificados generados con mkcert
// Ajustar si los archivos están en otra ubicación
const certFile = path.resolve(__dirname, '../../192.168.1.50+2.pem');
const keyFile  = path.resolve(__dirname, '../../192.168.1.50+2-key.pem');

const httpsConfig = fs.existsSync(certFile) && fs.existsSync(keyFile)
  ? { cert: fs.readFileSync(certFile), key: fs.readFileSync(keyFile) }
  : undefined; // Si no hay certs, arranca en HTTP normal

if (httpsConfig) {
  console.log('🔒 Vite: HTTPS activado');
} else {
  console.log('⚠️  Vite: HTTP (no se encontraron certificados SSL)');
}

export default defineConfig({
  plugins: [react()],
  server: {
    host:  true,
    port:  5173,
    https: httpsConfig,
    proxy: {
      '/api': {
        target:      httpsConfig ? 'https://localhost:3050' : 'http://localhost:3050',
        changeOrigin: true,
        secure:      false, // Aceptar certificado autofirmado del backend
      },
    },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});