import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Dominio final pendiente (ver AGENTS.md). Se usa una base de ejemplo para
// canonical, hreflang, Open Graph y sitemap.
export default defineConfig({
  site: 'https://iara.example',
  output: 'static',
  integrations: [sitemap()],
});
