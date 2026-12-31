/* RWD's CRM (Listez): the live-chat lead endpoint, as RWD specified it
   (Dec 2026):

     POST https://rwdnode.listez.in/save_live_chat
     header  apikey: <key>            (never in the body)
     body    form data: property_id, first_name, email, mobile, source,
             country, state, city, locality, budget
     required: mobile and source
     property_id must be the CRM's exact project name.

   RWD want every lead in the CRM rather than the Sheet: the chatbot and every
   form. The form's kind (site visit, careers, land offer...) leads the notes.
   The Sheet keeps getting everything as a backup, so a CRM outage loses
   nothing.
   The key is LISTEZ_API_KEY in the Vercel environment, never in code.

   Pure, so it can be tested without sending anything. */

export const LISTEZ_URL = 'https://rwdnode.listez.in/save_live_chat';

/* "source" is mandatory. "Live Chat" is from RWD's sample; "Website" for the
   forms is ours until RWD confirm the CRM's own value. */
export const listezSource = (route: string): string => (route === 'chat' ? 'Live Chat' : 'Website');

/* Fields that have their own CRM column, or are plumbing. Everything else a
   form sent (visit date, callback time, what an NRI is looking for...) goes
   into the notes so the caller sees it. */
const OWN = new Set(['name', 'phone', 'email', 'project', 'country', 'state', 'city', 'locality',
  'message', 'transcript', 'page', 'ctroute']);
const pretty = (k: string) => k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/* Site project name -> the CRM's exact property_id. Only names RWD has
   confirmed go here: a wrong name could file the lead against the wrong
   project, so an unmapped project is sent without a property_id and its
   name goes in the notes instead. "Water Front" is from RWD's own sample.
   TODO: the rest, once RWD sends the CRM's list. */
export const PROPERTY_IDS: Record<string, string> = {
  'RWD Waterfront': 'Water Front',
};

/* The CRM's sample is a bare 10-digit mobile. Indian numbers are brought to
   that shape (+91, 0091 and a leading 0 removed); anything else, such as an
   NRI's foreign number, is sent as its digits with a leading +. */
export function crmMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const india = digits.replace(/^(?:0091|91|0)(?=[6-9]\d{9}$)/, '');
  if (/^[6-9]\d{9}$/.test(india)) return india;
  if (/^0\d{9,10}$/.test(digits)) return digits; // Indian landline with STD code
  return raw.trim().startsWith('+') ? `+${digits}` : digits;
}

export interface LeadFields { [k: string]: string }

/* The form fields for one lead, or null if it cannot be sent (no mobile: the
   CRM requires one, and an email-only enquiry still reaches the Sheet). */
export function listezFields(f: LeadFields, route = 'chat', label = ''): Record<string, string> | null {
  const mobile = f.phone ? crmMobile(f.phone) : '';
  if (!mobile) return null;
  const property = PROPERTY_IDS[f.project ?? ''] ?? '';
  const extra = Object.entries(f)
    .filter(([k, v]) => !OWN.has(k) && v)
    .map(([k, v]) => `${pretty(k)}: ${v}`)
    .join('\n');
  const notes = [
    [label, f.project && !property ? `Project: ${f.project}` : '', f.page ? `Page: ${f.page}` : '']
      .filter(Boolean).join('\n'),
    extra,
    f.message ?? '',
    f.transcript ? `Chat:\n${f.transcript}` : '',
  ].filter(Boolean).join('\n\n');

  const out: Record<string, string> = {
    property_id: property,
    first_name: f.name ?? '',
    email: f.email ?? '',
    mobile,
    source: listezSource(route),
    /* The website does not ask where the visitor lives, so these are sent
       only if a form ever collects them, never guessed. */
    country: f.country ?? '',
    state: f.state ?? '',
    city: f.city ?? '',
    locality: f.locality ?? '',
    /* RWD's spec: "budget: feedback/configuration/notes". */
    budget: notes.slice(0, 4000),
  };
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return out;
}
