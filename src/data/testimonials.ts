/* Residents, in their own words. Four, from rwd.in's own testimonials —
   kept as data rather than markup so the homepage band and any later page
   quote the same source. */

export interface Testimonial {
  quote: string;
  name: string;
  project: string;
}

export const TESTIMONIALS: Testimonial[] = [
  {
    quote: 'Inside the city, a peaceful place like individual homes in a gated community — wide roads, greenery, and all the amenities are good. Kids and elders will love this place.',
    name: 'K. Sahithyaa',
    project: 'RWD Palm',
  },
  {
    quote: 'Secure, extremely green and serene — surrounded by trees.',
    name: 'Renjith Suryanarayanan',
    project: 'RWD Palm',
  },
  {
    quote: 'Situated in a prime locality with easy access to shops, hospitals and the railway station. One of the noted landmarks on Nelson Manickam Road.',
    name: 'Deepa Venkat',
    project: 'RWD Atlantis',
  },
  {
    quote: 'With its location in the heart of the city we made our choice at once. A pleasant buying experience with the RWD team — friendly, helpful and well informed.',
    name: 'Krishnan Venugopalan',
    project: 'RWD Corniche',
  },
];
