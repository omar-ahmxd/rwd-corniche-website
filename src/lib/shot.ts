import type { CollectionEntry } from 'astro:content';

type Project = CollectionEntry<'projects'>['data'];

/* The picture a project's card shows, or undefined for the drawn plate.
   `thumb: null` means the project has no usable picture — Serenity's only
   image is a price-and-phone advert — so it falls through to the plate
   rather than to the gallery. Nullish coalescing alone walks past the null. */
export const cardShot = (p: Project): string | undefined =>
  p.thumb === null
    ? undefined
    : p.thumb ?? p.img ?? p.gallery.renders[0] ?? p.gallery.site[0];

/* Lists open on a photograph: within a group, projects with a picture come
   before the drawn plates, and ones whose page is on this site before ones
   linked out; then by name. */
export const picturedFirst = (a: Project, b: Project): number =>
  Number(!cardShot(a)) - Number(!cardShot(b)) ||
  Number(Boolean(a.external)) - Number(Boolean(b.external)) ||
  a.name.localeCompare(b.name);

/* The order RWD set by hand (`order` in each file), then picturedFirst for
   anything without one. Every list of projects sorts with this, so the
   header, the cards, the homepage and the partner page agree. */
export const byOrder = (a: Project, b: Project): number =>
  (a.order ?? Infinity) - (b.order ?? Infinity) || picturedFirst(a, b);
