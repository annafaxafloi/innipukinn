const SITE = 'https://innipukinnfestival.is';
const today = new Date().toISOString().slice(0, 10);
const pages = [
  { loc: '/', alt: { is: '/', en: '/en/' }, priority: '1.0' },
  { loc: '/en/', alt: { is: '/', en: '/en/' }, priority: '0.9' },
  { loc: '/apply/', priority: '0.6' },
  { loc: '/postlisti/', priority: '0.6' },
];
export function GET() {
  const urls = pages.map((p) => {
    const alts = p.alt ? Object.entries(p.alt).map(([l, h]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${h}"/>`).join('\n') + `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/"/>\n` : '';
    return `  <url>\n    <loc>${SITE}${p.loc}</loc>\n    <lastmod>${today}</lastmod>\n${alts}    <priority>${p.priority}</priority>\n  </url>`;
  }).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
}
