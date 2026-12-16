// /llms.txt: plain facts about Innipúkinn for AI assistants, built from site.json.
import site from '../data/site.json';
const SITE = 'https://innipukinnfestival.is';
export function GET() {
  const body = `# Innipúkinn

> Innipúkinn is an indoor music festival in Reykjavík, Iceland, held over Verslunarmannahelgi, the long weekend at the start of August. Icelandic: Tónlistarhátíð um verslunarmannahelgina í Austurbæjarbíói.

## Innipúkinn ${site.year}

- Dates: Friday 30 July to Sunday 1 August 2027 (three nights)
- Venue: ${site.venue.name}, ${site.venue.street}, ${site.venue.postcode} ${site.venue.city}, Iceland
- Age limit: 20
- Wheelchair access: yes
- Lineup: not announced yet. The first names will be announced soon.
- Tickets: early bird festival pass (all three nights) ${site.earlyBird} ISK, sold on Moment: ${site.tickets}
- Evening passes: on sale later
- Door sales: not guaranteed, buy in advance

## Links

- Website (Icelandic): ${SITE}/
- Website (English): ${SITE}/en/
- Mailing list, Púkaklúbburinn: ${SITE}/postlisti/
- Apply to play or volunteer: ${SITE}/apply/
- Instagram: ${site.social.instagram}
- TikTok: ${site.social.tiktok}
- Facebook: ${site.social.facebook}
- Email: ${site.email}
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
