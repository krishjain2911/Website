import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://roundholesquarepeg.com',
  output: 'static',
  redirects: {
    '/solutions': '/#solutions',
    '/solutions/voice-agents': '/solutions/sonakshi',
    '/draw': '/events/manufacturing-summit-2026'
  },
  integrations: [],
  compressHTML: true,
  devToolbar: {
    enabled: false
  },
  build: {
    inlineStylesheets: 'auto'
  },
  vite: {
    envPrefix: ['PUBLIC_', 'NEXT_PUBLIC_'],
    build: {
      modulePreload: {
        polyfill: false,
        resolveDependencies: (_url, deps) => {
          return deps.filter((dep) => !dep.includes('Hero3D'));
        }
      }
    }
  }
});
