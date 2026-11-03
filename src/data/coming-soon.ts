/* Announced but not yet a project page: name, town, and the town's point on
   the map. Kept apart from the projects collection deliberately — these have
   no product, no RERA and nothing to link to, and letting them into the
   collection would mean every schema field being optional for their sake.
   A project graduates by getting its own markdown file and leaving here. */

export interface ComingSoon {
  name: string;
  place: string;
  at: [number, number];
}

/* Points are OpenStreetMap's gazetteer (Nominatim); Dindigul is the town
   rather than the centre of its district. */
export const COMING_SOON: ComingSoon[] = [
  { name: 'RWD QuadraH',            place: 'Kilpauk',        at: [13.08321, 80.23799] },
  { name: 'RWD JupiterH',           place: 'Dindigul',       at: [10.36730, 77.98030] },
  { name: 'IOS Ilse of Sky',        place: 'Ayapakkam',      at: [13.09909, 80.14252] },
  { name: 'Sky Light',              place: 'Thirumazhisai',  at: [13.05401, 80.06076] },
  { name: 'Sholavaram',             place: 'Sholavaram',     at: [13.23878, 80.16222] },
  { name: 'Melvisharam',            place: 'Melvisharam',    at: [12.91750, 79.27809] },
  { name: 'Vatalagundu',            place: 'Vatalagundu',    at: [10.16361, 77.75910] },
  { name: 'RWD Vista Marbella II',  place: 'Oragadam',       at: [12.83865, 79.94523] },
  { name: 'Canopy',                 place: 'Kodaikanal',     at: [10.23371, 77.49197] },
  { name: 'Coconut County',         place: 'Marakannam',     at: [12.19593, 79.94418] },
];

/* Nothing to open yet, so a click on one is a request to hear first: the
   enquiry form, with the project's name riding along for the sales desk. */
export const soonHref = (c: ComingSoon): string =>
  `/enquiry/?project=${encodeURIComponent(c.name)}&want=interest`;
