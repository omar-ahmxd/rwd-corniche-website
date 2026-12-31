import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/* One shape for every project, enforced at build time.

   The old site kept all fourteen projects in a 175-line array literal inside
   index.html. Nothing checked it: a mistyped key produced a blank section on
   production and no error anywhere. Here a bad field fails `astro build` with
   a filename and a line, which matters a great deal more now that the client
   wants monthly construction updates and live unit availability — data that
   changes often and gets edited by people who are not looking at the code. */

/* A figure and its label, as the project header prints them: ['229', 'Apartments']. */
const fact = z.tuple([z.string(), z.string()]);

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    /* ---- identity ---------------------------------------------------- */
    name: z.string(),
    /* Section ids whose data RWD has not yet confirmed. The brief marks
       several figures CONFIRM BEFORE GO-LIVE, so rather than let placeholder
       content quietly become production content, the page prints a note on
       any section listed here and `npm run build` lists them all. */
    provisional: z.array(z.string()).default([]),
    /* The URL is built from this, so it carries the location keyword:
       "rwd-waterfront-kolathur" -> /projects/rwd-waterfront-kolathur/.
       This is the single change that makes location SEO possible at all. */
    slug: z.string().regex(/^[a-z0-9-]+$/, 'lowercase, digits and hyphens only'),
    kind: z.enum(['Apartments', 'Plots', 'Villas', 'Mixed Use']),
    status: z.enum(['ongoing', 'upcoming', 'completed']),
    /* Where the project sits in its status group, everywhere projects are
       listed. RWD sets this order by hand (Nov 2026: Waterfront, Marbella,
       Birch, Bliss; then Corniche … Ecopolis). Lower comes first; a project
       without one goes after those that have one. */
    order: z.number().int().optional(),
    loc: z.string(),
    /* Postal locality + city, for the LocalBusiness/Residence JSON-LD. */
    locality: z.string().default('Chennai'),
    geo: z.object({ lat: z.number(), lng: z.number() }).optional(),

    /* ---- headline ---------------------------------------------------- */
    tagline: z.string().optional(),
    spec: z.string().optional(),
    possession: z.string().optional(),
    rera: z.string().optional(),
    /* The housing finance company the project is mortgaged to. Prints the
       lender's required disclosure near the foot of the project page. */
    lender: z.object({
      name: z.string(),
      logo: z.string(),
      logoAlt: z.string(),
    }).optional(),
    /* A project with its own domain links out instead of getting a page. */
    external: z.string().url().optional(),

    /* ---- search engines ---------------------------------------------- */
    /* Deliberately separate from `tagline`. A page title that reads well in a
       search result is rarely the line that reads well on the hero. */
    seoTitle: z.string().max(70).optional(),
    seoDescription: z.string().min(70).max(165).optional(),

    /* ---- the numbers strip ------------------------------------------- */
    specs: z.array(fact).default([]),

    /* ---- media ------------------------------------------------------- */
    img: z.string().optional(),
    thumb: z.string().nullable().optional(),
    typeCard: z.enum(['alt-g', 'alt-b']).optional(),
    /* Brief §08.10: the gallery is grouped, not one undifferentiated grid.
       A buyer wants to know which pictures are the actual site. */
    gallery: z.object({
      site: z.array(z.string()).default([]),
      renders: z.array(z.string()).default([]),
      amenities: z.array(z.string()).default([]),
    }).default({ site: [], renders: [], amenities: [] }),
    plans: z.array(z.object({
      label: z.string(),
      config: z.string().optional(),
      area: z.string().optional(),
      img: z.string(),
    })).default([]),
    videos: z.array(z.object({ id: z.string(), label: z.string() })).default([]),
    mapEmbed: z.string().optional(),

    /* ---- the selling argument ---------------------------------------- */
    /* Brief §08.4 asked for 5-7 reasons; RWD's own list for Marbella runs to
       12 (Nov 2026), so the cap is 12. Each reason may name its icon and
       carry a line under its headline (`note`); a bare string gets an icon
       picked from its words (components/project/Reasons.astro). */
    reasons: z.array(z.union([
      z.string(),
      z.object({ text: z.string(), note: z.string().optional(), icon: z.string().optional() }),
    ])).max(12).default([]),
    amenities: z.array(z.object({
      group: z.enum(['Amenities', 'Wellness', 'Sports', 'Kids', 'Community', 'Convenience', 'Landscape', 'Safety']),
      items: z.array(z.string()),
    })).default([]),
    specifications: z.array(z.object({ head: z.string(), body: z.string() })).default([]),
    /* Brief §08.9: landmarks grouped and with drive times, not a flat list. */
    nearby: z.array(z.object({
      group: z.enum(['Employment', 'Education', 'Healthcare', 'Retail', 'Transit']),
      /* Brochures print distance ("2.4 km") at least as often as drive
         time, and the two are not interchangeable, so each has its own field. */
      items: z.array(z.object({ name: z.string(), mins: z.number().optional(), distance: z.string().optional() })),
    })).default([]),
    /* Brief §08.13: 8-12 real buyer questions. Also feeds FAQPage JSON-LD,
       which is what wins the expandable answers in Google results. */
    faqs: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
    downloads: z.array(z.object({
      label: z.string(),
      file: z.string(),
      /* Commercially sensitive files sit behind the lead form. */
      gated: z.boolean().default(false),
    })).default([]),

    /* ---- the client's two new asks ----------------------------------- */
    /* Screenshot note: "month wise updates for only logged in customer and
       timeline". The timeline is public — it is proof of delivery, and it is
       exactly the transparency the brief argues for. The photographs behind
       each entry are the part that stays gated. */
    construction: z.array(z.object({
      month: z.string().regex(/^\d{4}-\d{2}$/, 'YYYY-MM'),
      milestone: z.string(),
      percent: z.number().min(0).max(100).optional(),
      photos: z.array(z.string()).default([]),
      gated: z.boolean().default(true),
    })).default([]),
    /* Availability by configuration. `units` omitted means "do not publish a
       number" rather than "zero left" — an important difference, and the
       reason this is optional rather than defaulted to 0. */
    availability: z.array(z.object({
      config: z.string(),
      area: z.string(),
      units: z.number().int().min(0).optional(),
      state: z.enum(['available', 'few-left', 'sold-out']).default('available'),
    })).default([]),
  }),
});

export const collections = { projects };
