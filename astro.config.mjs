import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://innipukinnfestival.is',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
