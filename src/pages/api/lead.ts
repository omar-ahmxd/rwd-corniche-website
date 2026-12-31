import type { APIRoute } from 'astro';
import { listezFields, LISTEZ_URL } from '../../lib/listez';

/* The one endpoint every form on the site posts to.
 *
 * Sales enquiries, site visits, customer support, land opportunities, channel
 * partner registrations, investor interest and NRI callbacks all arrive here
 * with a `route` telling them apart. One endpoint rather than seven because
 * the delivery problem is identical for all of them and the difference is a
 * field, not a pipeline.
 *
 * Delivery is deliberately not hard-wired to a mail vendor. It fans out to
 * whatever is configured, and every sink is optional:
 *
 *   LEAD_WEBHOOK_URL   POST the lead as JSON. This is the CRM slot. Point it
 *                      at the CRM directly, or at Zapier, Make or an Apps
 *                      Script writing to a Sheet, and it is also a durable
 *                      record that does not live in somebody's inbox.
 *   RESEND_API_KEY     Email via Resend's REST API. No dependency — it is a
 *                      fetch — and Reply-To is set to the enquirer so the
 *                      sales desk can just hit reply.
 *
 * So the CRM answer is no longer blocking: email now, webhook when they
 * decide, and the forms never change either time.
 *
 * It is a hard failure if nothing is configured or every sink fails. The one
 * thing this must never do is return 200 for a lead it did not deliver —
 * that is what the old site did, and it is why the client's brief says
 * "enquiries are not lost" in the first place.
 */

export const prerender = false;

/* Read at request time, not build time. Astro bakes `import.meta.env` into
   the bundle from .env files only, so a key set in the Vercel dashboard was
   never seen: the build dropped the webhook and email code entirely and
   every lead got a 503. process.env is the live value on each request. */
const env = (k: string): string | undefined => process.env[k] || undefined;

const ROUTES = new Set([
  'sales', 'visit', 'support', 'land', 'invest', 'careers', 'channel', 'nri', 'chat',
]);

/* Somebody who may buy. Careers, support, land and partner forms are not
   for Sales. */
const BUYER_ROUTES = new Set(['sales', 'visit', 'chat', 'nri', 'invest']);

/* Per-instance and therefore best-effort: serverless spreads requests across
   instances, so this thins a flood rather than stopping one. It is here
   because a public endpoint with no limit at all gets found within days. A
   real limit belongs at the edge, in Vercel's own WAF. */
const RATE = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (RATE.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  RATE.set(ip, hits);
  if (RATE.size > 5000) RATE.clear();
  return hits.length > MAX_PER_WINDOW;
}

const clean = (v: unknown, max = 2000): string =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const LABEL: Record<string, string> = {
  sales: 'Sales enquiry',
  visit: 'Site visit request',
  support: 'Customer support',
  land: 'Land opportunity',
  invest: 'Investor interest',
  careers: 'Careers',
  channel: 'Channel partner registration',
  nri: 'NRI enquiry',
  chat: 'Website chat lead',
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const fail = (status: number, error: string) =>
    new Response(JSON.stringify({ ok: false, error }), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'Expected JSON.');
  }

  /* A hidden field no person fills in. Bots fill everything. */
  if (clean(body.company)) return new Response(JSON.stringify({ ok: true }), { status: 200 });

  const route = clean(body.route, 40) || 'sales';
  if (!ROUTES.has(route)) return fail(400, 'Unknown route.');

  const name = clean(body.name, 120);
  const phone = clean(body.phone, 40);
  const email = clean(body.email, 160);

  if (!name) return fail(422, 'A name is required.');
  /* RWD's CRM will not take a lead without a mobile, and every lead goes
     there, so a number is required (every form already marks it required). */
  const digits = phone.replace(/\D/g, '').length;
  if (!phone) return fail(422, 'A mobile number is required.');
  if (digits < 8 || digits > 15) return fail(422, 'That mobile number does not look right.');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(422, 'That email address does not look right.');

  if (rateLimited(clientAddress ?? 'unknown')) {
    return fail(429, 'Too many submissions. Please try again in a minute, or call 044 4009 4009.');
  }

  /* Everything the form sent, minus the plumbing. Unknown fields are kept
     rather than dropped — a form gaining a field should not need this file
     edited, and a lead arriving with a field nobody reads is a much smaller
     problem than a lead arriving without one. */
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(body)) {
    if (k === 'route' || k === 'company') continue;
    const s = clean(v);
    if (s) fields[k] = s;
  }

  const lead = {
    route,
    label: LABEL[route] ?? route,
    receivedAt: new Date().toISOString(),
    page: clean(body.page, 200),
    fields,
  };

  const sinks: Promise<{ sink: string; ok: boolean; detail?: string }>[] = [];

  const webhook = env('LEAD_WEBHOOK_URL');
  if (webhook) {
    sinks.push(
      fetch(webhook, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(env('LEAD_WEBHOOK_SECRET')
            ? { Authorization: `Bearer ${env('LEAD_WEBHOOK_SECRET')}` }
            : {}),
        },
        body: JSON.stringify(lead),
      })
        /* Some receivers (Google Apps Script among them) can only answer
           200, and say no in the body instead. A body of {ok:false} is a
           refusal, whatever the status. */
        .then(async (r) => {
          if (!r.ok) return { sink: 'webhook', ok: false, detail: `HTTP ${r.status}` };
          const text = await r.text().catch(() => '');
          let refused = false;
          try { refused = JSON.parse(text)?.ok === false; } catch { /* not JSON: trust the status */ }
          return { sink: 'webhook', ok: !refused, detail: refused ? text.slice(0, 200) : undefined };
        })
        .catch((e) => ({ sink: 'webhook', ok: false, detail: String(e) })),
    );
  }

  /* RWD's CRM gets every lead (lib/listez.ts). Sent as form data with the
     key in an `apikey` header, as their spec asks. */
  const listezKey = env('LISTEZ_API_KEY');
  const crm = listezKey ? listezFields(fields, route, lead.label) : null;
  if (crm) {
    const form = new FormData();
    for (const [k, v] of Object.entries(crm)) form.append(k, v);
    sinks.push(
      fetch(env('LISTEZ_URL') ?? LISTEZ_URL, { method: 'POST', headers: { apikey: listezKey! }, body: form })
        .then(async (r) => {
          const text = await r.text().catch(() => '');
          /* Their response format is not documented yet: a non-2xx, or a
             JSON body that says it failed, counts as not delivered. */
          let refused = false;
          try {
            const j = JSON.parse(text);
            refused = j?.ok === false || j?.success === false || j?.status === false || j?.status === 'error';
          } catch { /* not JSON: trust the status */ }
          const ok = r.ok && !refused;
          if (!ok) console.error('[lead] CRM refused', r.status, text.slice(0, 300));
          return { sink: 'crm', ok, detail: ok ? undefined : `HTTP ${r.status} ${text.slice(0, 200)}` };
        })
        .catch((e) => ({ sink: 'crm', ok: false, detail: String(e) })),
    );
  }

  const resendKey = env('RESEND_API_KEY');
  if (resendKey) {
    const to = (env('LEAD_TO') ?? 'sales@rwd.in').split(',').map((s: string) => s.trim());
    const from = env('LEAD_FROM') ?? 'RWD Website <website@rwd.in>';
    const rows = Object.entries(fields)
      .map(([k, v]) => {
        const label = k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
        return `<tr><td style="padding:6px 16px 6px 0;color:#6C6860;font:500 12px/1.4 sans-serif;text-transform:uppercase;letter-spacing:.08em;vertical-align:top;white-space:nowrap">${esc(label)}</td><td style="padding:6px 0;font:400 15px/1.5 sans-serif;color:#100F0E">${esc(v).replace(/\n/g, '<br>')}</td></tr>`;
      })
      .join('');

    sinks.push(
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to,
          reply_to: email || undefined,
          subject: `${lead.label} — ${name}${fields.project ? ` · ${fields.project}` : ''}`,
          html:
            `<div style="max-width:620px;font:400 15px/1.6 sans-serif;color:#100F0E">` +
            `<p style="margin:0 0 4px;font:500 11px/1 sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#B08D57">${esc(lead.label)}</p>` +
            `<h1 style="margin:0 0 20px;font:400 26px/1.2 Georgia,serif">${esc(name)}</h1>` +
            `<table style="border-collapse:collapse;width:100%">${rows}</table>` +
            `<p style="margin:24px 0 0;padding-top:14px;border-top:1px solid #E3E3DC;font:400 12px/1.6 sans-serif;color:#6C6860">` +
            `Received ${esc(lead.receivedAt)}${lead.page ? ` from ${esc(lead.page)}` : ''}.` +
            `${email ? ' Reply to this email to answer directly.' : ''}</p></div>`,
        }),
      })
        .then(async (r) => ({ sink: 'email', ok: r.ok, detail: r.ok ? undefined : await r.text() }))
        .catch((e) => ({ sink: 'email', ok: false, detail: String(e) })),
    );
  }

  if (!sinks.length) {
    console.error('[lead] no delivery configured; lead dropped', JSON.stringify(lead));
    return fail(503, 'Enquiries are not connected yet. Please call 044 4009 4009.');
  }

  /* Buyer enquiries also go to RWD One, which tells the Sales team on
     WhatsApp. It is an alert, not a record, so it never counts as delivery
     and never fails the visitor. */
  const oneUrl = env('RWD_ONE_LEAD_URL');
  const oneKey = env('RWD_ONE_LEAD_KEY');
  const alert =
    oneUrl && oneKey && BUYER_ROUTES.has(route)
      ? fetch(oneUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-website-key': oneKey },
          body: JSON.stringify({
            name,
            phone,
            email: email || undefined,
            project: fields.project?.slice(0, 160),
            message: fields.message,
            form: lead.label,
          }),
          signal: AbortSignal.timeout(5000),
        })
          .then(async (r) => {
            const text = await r.text();
            if (!r.ok || JSON.parse(text).ok === false) console.warn('[lead] sales not alerted', r.status, text.slice(0, 200));
          })
          .catch((e) => console.warn('[lead] sales not alerted', String(e)))
      : null;

  const [results] = await Promise.all([Promise.all(sinks), alert]);
  const delivered = results.filter((r) => r.ok);

  /* Partial delivery still counts: the lead reached somebody. A total failure
     must not look like success, because the visitor is the only remaining
     copy of it and they need to be told to pick up the phone. */
  if (!delivered.length) {
    console.error('[lead] every sink failed', JSON.stringify({ lead, results }));
    return fail(502, 'We could not deliver that. Please call 044 4009 4009.');
  }
  if (delivered.length < results.length) {
    console.warn('[lead] partial delivery', JSON.stringify(results.filter((r) => !r.ok)));
  }

  return new Response(JSON.stringify({ ok: true, delivered: delivered.map((d) => d.sink) }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
