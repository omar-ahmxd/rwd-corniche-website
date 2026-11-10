/* An icon for each amenity, picked from its words. RWD asked for amenities
   as icons rather than a ticked list (Nov 2026). The content files name
   amenities freely ("GYM", "Gymnasium (indoor gym)", "Gym on 12th floor
   overlooking the Sea"), so this matches on words rather than keeping a
   lookup of exact strings that the next project would miss. Anything that
   matches nothing gets its category's icon (components/project/Amenities). */

const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

const I = {
  pool: svg('<path d="M2 18c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/><path d="M2 22c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/><path d="M8 14V5a2 2 0 0 1 4 0M16 14V5a2 2 0 0 0-4 0M8 8h8M8 11.5h8"/>'),
  gym: svg('<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>'),
  yoga: svg('<circle cx="12" cy="4.5" r="2"/><path d="M12 7v6M6 10l6 2 6-2M4 20c3-1.5 5-4 8-7 3 3 5 5.5 8 7"/>'),
  spa: svg('<path d="M12 20c-4 0-7-3-7-7 3 0 5.5 1.5 7 4 1.5-2.5 4-4 7-4 0 4-3 7-7 7z"/><path d="M12 17c-2-2.5-2-6 0-9 2 3 2 6.5 0 9z"/>'),
  steam: svg('<path d="M7 4c-1 1.5 1 2.5 0 4M12 4c-1 1.5 1 2.5 0 4M17 4c-1 1.5 1 2.5 0 4"/><path d="M3 12h18v3a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/>'),
  walk: svg('<circle cx="13" cy="4" r="2"/><path d="m9 21 2-6 3 3v3M7 12l3-4h4l2 4 3 1M11 15l1-5"/>'),
  ball: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  racket: svg('<ellipse cx="9.5" cy="9.5" rx="5.5" ry="6.5" transform="rotate(-45 9.5 9.5)"/><path d="m13.5 13.5 7 7M6 9.5h7M9.5 6v7"/>'),
  cricket: svg('<path d="m4 20 10-10 3 3L7 23"/><path d="m14 10 5-5 2 2-5 5"/><circle cx="18" cy="17" r="2"/>'),
  table: svg('<circle cx="8" cy="9" r="5"/><path d="m11.5 12.5 5 5M14.5 19.5l3-3"/><circle cx="18" cy="6" r="1.6"/>'),
  chess: svg('<path d="M8 21h8M9 21l1-8h4l1 8M10 13l-1-3h6l-1 3M12 3v4M10 5h4"/>'),
  games: svg('<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="16" cy="11" r=".9"/><circle cx="18" cy="14" r=".9"/>'),
  kids: svg('<path d="M4 21V8l4-4 4 4v13"/><path d="M12 12l8 9M4 13h8"/>'),
  sand: svg('<path d="M3 19h18M5 19c1-4 4-6 7-6s6 2 7 6"/><path d="M14 13V6l4 2-4 2"/>'),
  trampoline: svg('<ellipse cx="12" cy="15" rx="9" ry="2.5"/><path d="M5 16.5 4 21M19 16.5l1 4.5M12 4v6M10 6l2-2 2 2"/>'),
  climb: svg('<path d="M4 21 12 3l8 18z"/><circle cx="10" cy="12" r=".9"/><circle cx="14" cy="15" r=".9"/><circle cx="11" cy="17" r=".9"/>'),
  skate: svg('<path d="M4 15h13a3 3 0 0 0 3-3V5h-6v5H4z"/><circle cx="7" cy="19" r="2"/><circle cx="16" cy="19" r="2"/>'),
  club: svg('<path d="M3 21h18M5 21V10l7-6 7 6v11"/><path d="M9 21v-6h6v6M3 10h18"/>'),
  hall: svg('<path d="M3 9 12 4l9 5"/><path d="M5 9v10M9 9v10M15 9v10M19 9v10M3 21h18"/>'),
  party: svg('<path d="M8 21h8M12 21v-7"/><path d="M6 3h12l-1.5 7a4.5 4.5 0 0 1-9 0z"/><path d="M6.8 7h10.4"/>'),
  food: svg('<path d="M6 3v7a2 2 0 0 0 4 0V3M8 10v11M17 21V3c-2 1-3 4-3 7h3"/>'),
  lounge: svg('<path d="M4 12V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M2 12a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/><path d="M5 17v3M19 17v3"/>'),
  bed: svg('<path d="M3 19V6M3 13h18v6M21 19v-2M7 13V10h5v3"/>'),
  theatre: svg('<rect x="2" y="5" width="20" height="12" rx="1.5"/><path d="m10 8.5 5 2.5-5 2.5z"/><path d="M7 21h10"/>'),
  book: svg('<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>'),
  stage: svg('<path d="M2 20h20M4 20v-4h16v4"/><path d="M4 16c0-6 3.5-11 8-11s8 5 8 11"/>'),
  elders: svg('<circle cx="10" cy="4.5" r="2"/><path d="M10 7v6l-3 8M10 13l3 8M7 10l3-2 3 2v3"/><path d="M16 11v10"/>'),
  garden: svg('<path d="M12 22v-8"/><path d="M12 14c-4 0-6-3-6-7 4 0 6 3 6 7zM12 14c4 0 6-3 6-7-4 0-6 3-6 7z"/><path d="M5 22h14"/>'),
  tree: svg('<path d="M12 22v-6"/><path d="M12 16c-4 0-7-2.5-7-6 0-2.5 1.6-4.4 3.6-5.2A4.5 4.5 0 0 1 12 2a4.5 4.5 0 0 1 3.4 2.8C17.4 5.6 19 7.5 19 10c0 3.5-3 6-7 6z"/>'),
  pond: svg('<ellipse cx="12" cy="16" rx="9" ry="4"/><path d="M8 16c1-1 2-1 3 0M13 17c1-1 2-1 3 0"/><path d="M12 12V6M12 9c-2 0-3-1.5-3-3"/>'),
  water: svg('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9 14a3 3 0 0 0 3 3"/>'),
  rain: svg('<path d="M7 13a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1A4 4 0 1 1 17 13z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>'),
  sun: svg('<rect x="3" y="11" width="18" height="9" rx="1"/><path d="M3 15.5h18M9 11v9M15 11v9"/><circle cx="12" cy="5" r="2"/><path d="M12 1v1M17 5h1M6 5h1"/>'),
  power: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  ev: svg('<rect x="4" y="3" width="10" height="18" rx="2"/><path d="m10 7-2 4h3l-2 4M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-2-2"/>'),
  car: svg('<path d="M5 13 7 7h10l2 6"/><rect x="3" y="13" width="18" height="5" rx="1.5"/><path d="M6 18v2M18 18v2"/><path d="M9 3c-.5 1 .5 1.5 0 2.5M13 3c-.5 1 .5 1.5 0 2.5"/>'),
  lift: svg('<rect x="4" y="2" width="16" height="20" rx="1.5"/><path d="M12 2v20M7.5 9l1.5-2 1.5 2M14 7l1.5 2 1.5-2"/>'),
  cctv: svg('<path d="M3 7l13-3 2 6-13 3z"/><path d="M14 11l1 4h4M5 12l1 4M3 20v-6M3 17h4"/>'),
  shield: svg('<path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'),
  gate: svg('<path d="M3 21V8M21 21V8M3 8h18M3 12h18M7 8v13M11 8v13M15 8v13M19 8v13"/>'),
  fire: svg('<path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-2 2-2.5 4-2.5 5.5C11 9 9 7.5 9 5c-2.5 2-4 5.5-4 10a7 7 0 0 0 7 7z"/><path d="M12 22a3 3 0 0 0 3-3c0-2-3-4-3-4s-3 2-3 4a3 3 0 0 0 3 3z"/>'),
  road: svg('<path d="M8 3 4 21M16 3l4 18"/><path d="M12 4v3M12 10v3M12 16v4"/>'),
  light: svg('<path d="M6 21V5a2 2 0 0 1 2-2h6"/><path d="M14 3h3l2 4h-7z"/><path d="M15.5 9.5v1.5M4 21h4"/>'),
  shop: svg('<path d="M4 9h16l-1.5 12h-13z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/>'),
  laundry: svg('<rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="13" r="5"/><path d="M4 6h16M7 4h1"/>'),
  gas: svg('<path d="M6 21h12M8 21V8a4 4 0 0 1 8 0v13"/><path d="M12 4V2M10 12h4"/>'),
  tv: svg('<rect x="2" y="7" width="20" height="13" rx="2"/><path d="m8 3 4 4 4-4"/>'),
  stp: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/>'),
  people: svg('<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15 14.2c.6-.1 1.3-.2 2-.2 2.8 0 5 2.2 5 5"/>'),
  land: svg('<path d="M3 20 9 9l4 6 3-4 5 9z"/>'),
  lobby: svg('<path d="M4 21V4h16v17"/><path d="M9 21v-8h6v8M2 21h20"/><path d="M8 8h8"/>'),
  adventure: svg('<path d="M2 6l20 3"/><path d="M12 7.5v5M9 18l3-5.5 3 5.5M10 15h4"/>'),
} as const;

export const AMENITY_ICON = I;

/* Ordered: the first rule that matches wins, so the specific comes before
   the general ("Kids' Pool" is a pool, "Swimming pool with change room" too,
   but "Gym on 12th floor" is a gym, not a floor). */
const RULES: [RegExp, keyof typeof I][] = [
  [/zip line|atv|archery|zorb/i, 'adventure'],
  /* Named for something bigger than the word that would catch them. */
  [/indoor games/i, 'games'],
  [/suite/i, 'bed'],
  [/amphi/i, 'stage'],
  [/pool/i, 'pool'],
  [/steam|sauna|shower/i, 'steam'],
  [/spa|salon|massage|aroma/i, 'spa'],
  [/yoga|meditation|aerobic|prayer/i, 'yoga'],
  [/gym|fitness/i, 'gym'],
  [/jogging|walking|walk|track|pedestrian/i, 'walk'],
  [/cricket/i, 'cricket'],
  [/table tennis/i, 'table'],
  [/badminton|tennis|squash/i, 'racket'],
  [/basket|volley|futsal|football|court/i, 'ball'],
  [/chess|carrom|billiard/i, 'chess'],
  [/games/i, 'games'],
  [/trampoline/i, 'trampoline'],
  [/sand ?pit/i, 'sand'],
  [/climb/i, 'climb'],
  [/skat/i, 'skate'],
  [/kid|child|play/i, 'kids'],
  [/club[- ]?house|club /i, 'club'],
  [/theatre|av room|cinema/i, 'theatre'],
  [/library|reading/i, 'book'],
  [/elder|senior/i, 'elders'],
  [/caf[eé]|restaurant|dining/i, 'food'],
  [/party|banquet/i, 'party'],
  [/multi-? ?purpose|hall|association/i, 'hall'],
  [/lounge|atrium|sitting|seating/i, 'lounge'],
  [/caretaker|pavilion/i, 'people'],
  [/lobby|entrance/i, 'lobby'],
  [/pond|lake/i, 'pond'],
  [/rain ?water/i, 'rain'],
  [/stp|sewage/i, 'stp'],
  [/wtp|water treatment|\bro\b|sump|ground ?water|potable|metro water|bore/i, 'water'],
  [/solar/i, 'sun'],
  [/electric vehicle|\bev\b|charging/i, 'ev'],
  [/car wash/i, 'car'],
  [/lift/i, 'lift'],
  [/cctv|camera/i, 'cctv'],
  [/fire/i, 'fire'],
  [/boom barrier|gated|compound/i, 'gate'],
  [/security|access control/i, 'shield'],
  [/back ?-?up|\bdg\b|generator|power/i, 'power'],
  [/street ?light/i, 'light'],
  [/road/i, 'road'],
  [/gas/i, 'gas'],
  [/dth|tv/i, 'tv'],
  [/laundry/i, 'laundry'],
  [/store|mall|shop|convenio/i, 'shop'],
  [/tree|nature|forest|miyawaki/i, 'tree'],
  [/garden|landscap|lawn|park|osr|hardscape|hedge|grass/i, 'garden'],
  [/elevated|land|plot|ready to build/i, 'land'],
];

/* The icon for one amenity, or undefined to use its category's. */
export const amenityIcon = (name: string): string | undefined => {
  const hit = RULES.find(([re]) => re.test(name));
  return hit ? I[hit[1]] : undefined;
};
