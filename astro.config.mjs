// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import serviceWorker from './src/pwa/integration.mjs';

// GitHub Pages serves this repo as a project site under /sunpaw/ (the user
// site ecyzhi.github.io has the custom domain, so it ends up at ecyzhi.com/sunpaw/).
export default defineConfig({
  site: 'https://ecyzhi.com',
  base: '/sunpaw',
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [react(), serviceWorker()],
});
