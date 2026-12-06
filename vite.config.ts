import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const supabaseUrl = env.VITE_SUPABASE_URL?.trim();
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (supabaseUrl || publishableKey || env.VITE_CMS_REQUIRED === 'true') {
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(supabaseUrl ?? '') ||
        !/^sb_publishable_[a-z0-9_-]+$/i.test(publishableKey ?? '')) {
      throw new Error('CMS setup requires an HTTPS Supabase Project URL and an sb_publishable_ key. Do not use a secret or service-role key.');
    }
  }
  if (Object.keys(env).some(key => /^VITE_.*(?:CLOUDINARY.*SECRET|SUPABASE.*SERVICE_ROLE|SUPABASE.*SECRET)/i.test(key))) {
    throw new Error('Server-only credentials cannot use the VITE_ prefix.');
  }

  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GOOGLE_MAPS_PLATFORM_KEY': JSON.stringify(process.env.GOOGLE_MAPS_PLATFORM_KEY || ''),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
