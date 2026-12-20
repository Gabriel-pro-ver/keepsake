import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// The public address lives in ONE place: VITE_SITE_URL (no trailing slash).
// When the real domain is bought, change that single value in Cloudflare and redeploy.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const site = (env.VITE_SITE_URL || 'https://keepsake.yudestiny162.workers.dev').replace(/\/+$/, '')
  return {
    plugins: [
      react(),
      {
        name: 'site-url',
        transformIndexHtml: (html: string) => html.replaceAll('__SITE_URL__', site),
        generateBundle() {
          this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /$\nDisallow: /s/\nDisallow: /vault\n\nSitemap: ${site}/sitemap.xml\n` })
          this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}/</loc></url></urlset>\n` })
        },
      },
    ],
  }
})
