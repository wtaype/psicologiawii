// @ts-check
import { defineConfig, passthroughImageService } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import fs from 'node:fs';
import { linkweb } from './src/wii.js';

const siteUrl = process.env.CF_PAGES_URL || process.env.PUBLIC_SITE_URL || linkweb;

export default defineConfig({
  site: siteUrl,
  base: '/',
  compressHTML: true,
  devToolbar: { enabled: false },

  build: {
    inlineStylesheets: 'always'
  },

  image: {
    service: passthroughImageService()
  },

  vite: {
    server: {
      proxy: {
        '/api': 'http://127.0.0.1:8787',
        '/media': 'http://127.0.0.1:8787'
      }
    },
    build: {
      target: 'esnext',
      minify: 'esbuild',
      cssMinify: true,
      cssCodeSplit: true,
      sourcemap: false,
      chunkSizeWarningLimit: 1000,
      esbuild: {
        drop: ['console', 'debugger'],
        legalComments: 'none'
      },
      rollupOptions: {
        output: {
          entryFileNames: '_astro/app.[hash].js',
          chunkFileNames(chunkInfo) {
            if (chunkInfo.name.includes('Principal') || chunkInfo.name.includes('astro_type_script')) {
              return '_astro/app.[hash].js';
            }
            return '_astro/[name].[hash].js';
          },
          manualChunks(id) {
            const norm = id.replace(/\\/g, '/');
            if (norm.includes('node_modules/firebase') || norm.includes('node_modules/@firebase')) {
              return 'vendor-firebase';
            }
            if (norm.includes('node_modules')) {
              return 'vendor';
            }
          }
        }
      }
    },
    optimizeDeps: {
      include: ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/app-check', 'qrcode']
    }
  },

  integrations: [
    sitemap({
      filter: (page) => !['/personal', '/cliente', '/login'].some((x) => page.includes(x)),
      serialize(item) {
        item.lastmod = new Date().toISOString().split('T')[0];
        const p = new URL(item.url).pathname.replace(/\/$/, '') || '/';
        const pri = p === '/' || p === '/en' ? 1.0 : ['/citas', '/blog', '/acerca', '/contacto', '/redes'].some((x) => p.includes(x)) ? 0.8 : 0.6;
        const freq = pri === 1.0 ? 'daily' : pri === 0.8 ? 'weekly' : 'monthly';
        return Object.assign(item, { priority: pri, changefreq: freq });
      }
    }),
    {
      name: 'copy-sitemap',
      hooks: {
        'astro:build:done': async ({ dir }) => {
          const f = new URL('sitemap-0.xml', dir);
          const t = new URL('sitemap.xml', dir);
          if (fs.existsSync(f)) fs.copyFileSync(f, t);
        }
      }
    }
  ]
});
