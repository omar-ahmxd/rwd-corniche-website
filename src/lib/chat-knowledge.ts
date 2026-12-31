/* What the website chatbot knows, built from the same project files the site
   renders. One source: when a project page is corrected (the Vista Marbella
   acreage, Dec 2026), the bot is corrected by the same edit, and it can never
   quote a figure the site does not show.

   Sections RWD has not confirmed (a project's `provisional` list) are left
   out, so the bot does not repeat what the page itself flags as unconfirmed.
   Pure, with no astro:content import, so it can be tested on its own. */

export interface ProjectLike {
  data: Record<string, any>;
  body?: string;
}

const STATUS: Record<string, string> = {
  ongoing: 'Ongoing (now selling)',
  upcoming: 'Upcoming',
  completed: 'Completed and handed over',
};

/* The section ids a page marks provisional, mapped to the fields they cover. */
const SECTION_FIELDS: Record<string, string[]> = {
  overview: ['body'],
  amenities: ['amenities'],
  construction: ['construction'],
  specifications: ['specifications'],
  nearby: ['nearby'],
  faqs: ['faqs'],
  availability: ['availability'],
  reasons: ['reasons'],
};

/* Markdown to plain prose: the bot needs the words, not the markup. */
function plain(md: string): string {
  return md
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function projectFacts(p: ProjectLike, site = 'https://www.rwd.in'): string {
  const d = p.data;
  const skip = new Set<string>();
  for (const id of d.provisional ?? []) for (const f of SECTION_FIELDS[id] ?? [id]) skip.add(f);
  const has = (f: string, v: unknown) => !skip.has(f) && v != null && !(Array.isArray(v) && !v.length);

  const out: string[] = [`## ${d.name}`];
  const line = (label: string, v?: string) => { if (v) out.push(`${label}: ${v}`); };
  line('Status', STATUS[d.status] ?? d.status);
  line('Type', d.kind);
  line('Location', [d.loc, d.locality].filter(Boolean).join(', '));
  line('Page', d.external ?? `${site}/projects/${d.slug}/`);
  line('Tagline', d.tagline);
  line('Summary', d.spec);
  line('Possession', d.possession);
  line('TN RERA No.', d.rera);
  if (has('specs', d.specs)) line('Key figures', d.specs.map(([v, l]: string[]) => `${v} ${l}`).join('; '));
  if (has('body', p.body) && p.body!.trim()) out.push(`Overview: ${plain(p.body!)}`);
  if (has('reasons', d.reasons)) {
    out.push('Highlights:');
    for (const r of d.reasons) out.push(typeof r === 'string' ? `- ${r}` : `- ${r.text}${r.note ? `: ${r.note}` : ''}`);
  }
  if (has('plans', d.plans)) {
    const labels = d.plans.map((x: any) => [x.label, x.config, x.area].filter(Boolean).join(', '));
    line('Floor plans and layouts on the page', labels.join('; '));
  }
  if (has('availability', d.availability)) {
    out.push('Availability:');
    for (const a of d.availability) {
      const state = a.state === 'sold-out' ? 'sold out' : a.state === 'few-left' ? 'few left' : 'available';
      out.push(`- ${a.config}, ${a.area}: ${state}${a.units != null ? ` (${a.units} units)` : ''}`);
    }
  }
  if (has('amenities', d.amenities)) {
    out.push('Amenities:');
    for (const g of d.amenities) out.push(`- ${g.group}: ${g.items.join(', ')}`);
  }
  if (has('specifications', d.specifications)) {
    out.push('Specifications:');
    for (const s of d.specifications) out.push(`- ${s.head}: ${plain(s.body)}`);
  }
  if (has('nearby', d.nearby)) {
    out.push('Nearby:');
    for (const g of d.nearby) {
      const items = g.items.map((i: any) => i.name + (i.distance ? ` (${i.distance})` : i.mins != null ? ` (${i.mins} min drive)` : ''));
      out.push(`- ${g.group}: ${items.join(', ')}`);
    }
  }
  if (has('construction', d.construction)) {
    const last = [...d.construction].sort((a: any, b: any) => a.month.localeCompare(b.month)).pop();
    if (last) line('Latest construction update', `${last.month}: ${last.milestone}${last.percent != null ? ` (${last.percent}%)` : ''}`);
  }
  if (has('faqs', d.faqs)) {
    out.push('FAQs:');
    for (const f of d.faqs) out.push(`Q: ${f.q}\nA: ${plain(String(f.a))}`);
  }
  return out.join('\n');
}

/* Ongoing projects first, in RWD's own order, since those are the ones a
   visitor can still buy into. */
export function knowledgeBase(projects: ProjectLike[], site?: string): string {
  const rank = (s: string) => (s === 'ongoing' ? 0 : s === 'upcoming' ? 1 : 2);
  const sorted = [...projects].sort((a, b) =>
    rank(a.data.status) - rank(b.data.status) ||
    (a.data.order ?? 999) - (b.data.order ?? 999) ||
    String(a.data.name).localeCompare(String(b.data.name)));
  return sorted.map((p) => projectFacts(p, site)).join('\n\n');
}
