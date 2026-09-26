/* One place that decides where a project lives, so a link in the header, a
   card on the homepage, a sitemap entry and a JSON-LD `url` can never
   disagree. Projects with their own domain keep it and are linked out to. */

export interface Linkable {
  slug: string;
  external?: string | undefined;
}

export const projectHref = (p: Linkable): string =>
  p.external ?? `/projects/${p.slug}/`;

/* Absolute, for canonical tags, Open Graph and structured data. */
export const absolute = (path: string, site: URL | undefined): string =>
  new URL(path, site ?? 'https://www.rwd.in').href;
