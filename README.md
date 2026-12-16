# innipukinnfestival.is

Static Astro site plus two small PHP files and a Google Apps Script.

- `npm install`, then `npm run build`. Upload the contents of `dist/` to `public_html` on Hostinger.
- Photos: `src/assets/photos/`. Copy: `src/components/HomePage.astro` (both languages), `src/data/site.json` (dates, prices, links).
- Mailing list: `public/api/subscribe.php` -> MailerLite.
- Forms: `apps-script/Code.gs` -> master spreadsheet. Setup in `apps-script/SETUP.md`.
- Server settings: `apps-script/config.sample.php`, copied to `innipukinn-config.php` one folder above `public_html`.
