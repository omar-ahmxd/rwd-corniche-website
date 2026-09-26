// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';

/* Static by default. Every marketing page is prerendered to real HTML at a
   real URL — which is the whole point of the move, and the thing the hash
   router could never do. The handful of routes that need a server (lead
   capture, chat, the logged-in customer view) opt in with
   `export const prerender = false` per route. */
export default defineConfig({
  site: 'https://www.rwd.in',
  output: 'static',
  adapter: vercel(),
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  integrations: [
    /* Generated from the routes that actually built, so it can never list a
       page that does not exist or miss one that does. The pages still being
       migrated carry noindex and are filtered out here to match. */
    sitemap({
      /* /enquiry/ is a form, and /customer/ is still a stub — both carry
         noindex, so keeping them out of the sitemap matches. */
      filter: (page) => !/\/(enquiry|customer)\/$/.test(page),
    }),
  ],
});
