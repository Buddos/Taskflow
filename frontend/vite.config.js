import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = fileURLToPath(new URL('.', import.meta.url));
const backendRoot = resolve(frontendRoot, '../backend');

export default defineConfig(({ mode }) => {
  const frontendEnv = loadEnv(mode, frontendRoot, 'VITE_');
  const backendUrl = loadEnv(mode, backendRoot, 'SUPABASE_URL');
  const backendAuthUrl = loadEnv(mode, backendRoot, 'SUPABASE_AUTH_URL');
  const backendAnonKey = loadEnv(mode, backendRoot, 'SUPABASE_ANON_KEY');
  const anonKey = (
    frontendEnv.VITE_SUPABASE_ANON_KEY || backendAnonKey.SUPABASE_ANON_KEY || ''
  ).replace(/\s/g, '');

  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(
        frontendEnv.VITE_SUPABASE_URL
          || backendAuthUrl.SUPABASE_AUTH_URL
          || backendUrl.SUPABASE_URL
          || '',
      ),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(anonKey),
    },
    server: {
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
    },
  };
});