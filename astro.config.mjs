import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

function getPublishedArticleMap() {
  const map = new Map();
  const articlesDir = path.resolve(process.cwd(), 'src/content/articles');
  if (!fs.existsSync(articlesDir)) return map;

  for (const file of fs.readdirSync(articlesDir)) {
    if (!file.endsWith('.json')) continue;
    try {
      const data = JSON.parse(fs.readFileSync(path.join(articlesDir, file), 'utf-8'));
      if (data?.status === 'published' && data?.slug) {
        map.set(data.slug, data);
      }
    } catch {
      // Ignore invalid JSON during config load; schema validation runs on build.
    }
  }
  return map;
}

const publishedArticlesBySlug = getPublishedArticleMap();
const hiddenSolutionPaths = new Set([
  '/solutions/enquiry-to-quotation',
  '/solutions/dispatch-operations-management',
  '/solutions/first-minute-lineup',
  '/solutions/smart-dock',
]);

// https://astro.build/config
export default defineConfig({
  site: 'https://roundholesquarepeg.com',
  output: 'static',
  redirects: {
    '/solutions': '/#solutions',
    '/solutions/voice-agents': '/solutions/sonakshi',
    '/draw': '/events/manufacturing-summit-2026',
    '/events/manufacturing-summit-2026/poll': '/events/manufacturing-summit-2026',
    '/events/manufacturing-summit-2026/poll/live': '/events/manufacturing-summit-2026',
    '/events/manufacturing-summit-2026/bottlenecks': '/events/manufacturing-summit-2026',
    '/events/manufacturing-summit-2026/bottlenecks/result': '/events/manufacturing-summit-2026',
  },
  integrations: [
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\/+$/, '') || '/';
        if (pathname.startsWith('/admin')) return false;
        if (hiddenSolutionPaths.has(pathname)) return false;
        return true;
      },
      serialize: (item) => {
        const pathname = new URL(item.url).pathname.replace(/\/+$/, '') || '/';
        if (pathname === '/peg-board/articles') {
          return {
            ...item,
            changefreq: 'weekly',
            priority: 0.7,
          };
        }
        if (pathname.startsWith('/peg-board/articles/')) {
          const slug = pathname.slice('/peg-board/articles/'.length);
          const article = publishedArticlesBySlug.get(slug);
          if (article) {
            return {
              ...item,
              lastmod: article.updatedAt,
              changefreq: 'monthly',
              priority: 0.8,
            };
          }
        }
        return item;
      },
    }),
  ],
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
