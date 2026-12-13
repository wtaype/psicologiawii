// @ts-check
import { defineConfig, passthroughImageService } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import fs from 'node:fs';
import { linkweb } from './src/wii.js';

function readLocalEnv() {
  const out = {};
  try {
    if (!fs.existsSync('.env')) return out;
    for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      let val = m[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      out[m[1]] = val;
    }
  } catch {}
  return out;
}

function wiCloudflareLocalDev() {
  let platformPromise = null;
  const getPlatform = () => {
    if (!platformPromise) {
      platformPromise = import('wrangler')
        .then(({ getPlatformProxy }) => getPlatformProxy({ configPath: './wrangler.jsonc', persist: true }))
        .catch((err) => {
          console.warn('[wiCloudflareLocalDev] Modo semillas locales:', err?.message || err);
          return null;
        });
    }
    return platformPromise;
  };

  return {
    name: 'wi-cloudflare-local-dev',
    apply: 'serve',
    configureServer(server) {
      server.httpServer?.once('close', async () => {
        try {
          const p = await platformPromise;
          await p?.dispose?.();
        } catch {}
      });

      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '';
        if (!rawUrl.startsWith('/api/') && rawUrl !== '/api' && !rawUrl.startsWith('/media/')) {
          return next();
        }
        try {
          const platform = await getPlatform();
          if (!platform?.env?.DB) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, offlineLocal: true }));
            return;
          }

          const envVars = readLocalEnv();
          const method = (req.method || 'GET').toUpperCase();
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (v === undefined) continue;
            headers.set(k, Array.isArray(v) ? v.join(', ') : String(v));
          }

          let body;
          if (method !== 'GET' && method !== 'HEAD') {
            const chunks = [];
            for await (const chunk of req) chunks.push(chunk);
            if (chunks.length) body = Buffer.concat(chunks);
          }

          const webReq = new Request(`http://${req.headers.host || 'localhost:4321'}${rawUrl}`, {
            method,
            headers,
            ...(body ? { body } : {})
          });

          const mod = await server.ssrLoadModule('/worker.js');
          const ctx = platform.ctx || { waitUntil: (p) => Promise.resolve(p).catch(() => {}) };
          const webRes = await mod.default.fetch(webReq, { ...envVars, ...platform.env }, ctx);

          res.statusCode = webRes.status;
          webRes.headers.forEach((v, k) => {
            const kl = k.toLowerCase();
            if (kl !== 'content-encoding' && kl !== 'transfer-encoding') {
              res.setHeader(k, v);
            }
          });
          res.end(Buffer.from(await webRes.arrayBuffer()));
        } catch (err) {
          console.warn('[wiCloudflareLocalDev] Fallback local:', err?.message || err);
          if (!res.headersSent) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, offlineLocal: true, error: String(err?.message || err) }));
          }
        }
      });
    }
  };
}

const siteUrl = process.env.CF_PAGES_URL || process.env.PUBLIC_SITE_URL || linkweb;

export default defineConfig({
  site: siteUrl,
  base: '/',
  i18n: {
    defaultLocale: 'es',
    locales: ['es', 'en'],
    routing: {
      prefixDefaultLocale: false
    }
  },
  prefetch: true,
  compressHTML: true,
  devToolbar: { enabled: false },

  build: {
    inlineStylesheets: 'always'
  },

  image: {
    service: passthroughImageService()
  },

  vite: {
    plugins: [wiCloudflareLocalDev()],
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
          manualChunks(id) {
            const norm = id.replace(/\\/g, '/');
            if (norm.includes('firebase/firestore') || norm.includes('@firebase/firestore')) {
              return 'vendor-firebase-db';
            }
            if (norm.includes('node_modules/firebase') || norm.includes('node_modules/@firebase')) {
              return 'vendor-firebase-auth';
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
      i18n: {
        defaultLocale: 'es',
        locales: {
          es: 'es-PE',
          en: 'en-US'
        }
      },
      filter: (page) => !['/personal', '/cliente', '/login', '/404'].some((x) => page.includes(x)),
      serialize(item) {
        item.lastmod = new Date().toISOString().split('T')[0];
        const p = new URL(item.url).pathname.replace(/\/$/, '') || '/';
        const pri = p === '/' || p === '/en' ? 1.0 : ['/agendar', '/blog', '/acerca', '/contacto', '/redes'].some((x) => p.includes(x)) ? 0.8 : 0.6;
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
          const nfIdx = new URL('404/index.html', dir);
          const nfHtml = new URL('404.html', dir);
          if (fs.existsSync(nfIdx)) fs.copyFileSync(nfIdx, nfHtml);

          const origin = String(siteUrl || linkweb).replace(/\/+$/, '');
          const robotsTxt = [
            'User-agent: *',
            'Allow: /',
            'Disallow: /personal/',
            'Disallow: /cliente/',
            'Disallow: /login/',
            'Disallow: /en/login/',
            'Disallow: /api/',
            '',
            `Sitemap: ${origin}/sitemap-index.xml`,
            `Sitemap: ${origin}/sitemap.xml`,
            ''
          ].join('\n');
          fs.writeFileSync(new URL('robots.txt', dir), robotsTxt, 'utf8');
        }
      }
    }
  ]
});
