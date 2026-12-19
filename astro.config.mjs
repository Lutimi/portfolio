// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  integrations: [mdx(), react(), {
    name: 'case-narration',
    hooks: {
      'astro:build:done': async ({dir}) => {
        const {renderCase} = await import('./scripts/narracion.mjs');
        await renderCase(dir);
      }
    }
  }],
  i18n: {
    locales: ['en', 'es'],
    defaultLocale: 'en',
    routing: {
      prefixDefaultLocale: false
    }
  },
  vite: {
    plugins: [tailwindcss()]
  }
});
