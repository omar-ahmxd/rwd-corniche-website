import type { CollectionEntry } from 'astro:content';
import { COMING_SOON, soonHref } from '../data/coming-soon';
import { projectHref } from './urls';

/* The pin list, built on the server from the projects collection so the map
   page ships its data as JSON rather than re-deriving it in the browser the
   way the homepage footprint does. One shape for a built project and for an
   announced one, because the map draws them the same way. */

export interface Pin {
  id: string;
  name: string;
  place: string;
  at: [number, number];
  soon: boolean;
  status: string;
  kind: string;
  spec: string;
  tagline: string;
  rera: string;
  img: string;
  href: string;
  /* Coming soon only: where "Register interest" goes. */
  ask?: string;
  external: boolean;
  /* For the drawn plate a project with no render falls back to: a lattice of
     plots, or its own initial in outline. */
  plots: boolean;
  initial: string;
}

/* Places with no project map link of their own. From OpenStreetMap's
   gazetteer; Dindigul is the town rather than the centre of its district. */
const PLACE_GEO: Record<string, [number, number]> = {
  Nemam: [13.07716, 80.02757],
  Oragadam: [12.83865, 79.94523],
  Vedanthangal: [12.56085, 79.86184],
};

export function buildPins(entries: CollectionEntry<'projects'>['data'][]): Pin[] {
  const built: Pin[] = entries.flatMap((p) => {
    const at = p.geo ? ([p.geo.lat, p.geo.lng] as [number, number]) : PLACE_GEO[p.loc];
    if (!at) return [];
    /* Corniche's own render is 24MB and some galleries open on a site plan,
       so prefer the thumb, then the render, then the first gallery frame that
       shows the place rather than a drawing.

       `thumb: null` is not the same as no thumb: it is the content file
       saying this project has no usable picture. Serenity's only image is a
       price-and-phone advert, and `??` walked straight past the null and put
       the advert on the map. An explicit null means no picture at all. */
    const img =
      p.thumb === null
        ? ''
        : p.thumb ??
          p.img ??
          [...p.gallery.site, ...p.gallery.renders].find((u) => !/map|plan|rera/i.test(u.split('/').pop() ?? '')) ??
          '';
    return [{
      id: p.slug,
      name: p.name,
      place: p.loc,
      at,
      soon: false,
      status: p.status,
      kind: p.kind,
      spec: p.spec ?? '',
      tagline: p.tagline ?? '',
      rera: p.rera?.split('·')[0].trim() ?? '',
      img,
      href: projectHref(p),
      external: Boolean(p.external),
      plots: /plot/i.test(p.kind),
      initial: p.name.replace(/^RWD\s*/, '').charAt(0),
    }];
  });

  const soon: Pin[] = COMING_SOON.map((c) => ({
    id: `soon-${c.place}-${c.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    name: c.name,
    place: c.place,
    at: c.at,
    soon: true,
    status: 'upcoming',
    kind: '',
    spec: '',
    tagline: '',
    rera: '',
    img: '',
    href: '',
    ask: soonHref(c),
    external: false,
    plots: false,
    initial: c.name.replace(/^RWD\s*/, '').charAt(0),
  }));

  return [...built, ...soon];
}
