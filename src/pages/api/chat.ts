import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import OpenAI from 'openai';
import { knowledgeBase } from '../../lib/chat-knowledge';
import { buildRequest, parseInput, parseReply, unusable, FALLBACK_REPLY } from '../../lib/chat-core';

/* The website chatbot. The rules live in lib/chat-core.ts; this is the HTTP
   glue: rate limit, call the model, answer in JSON.

   Needs OPENAI_API_KEY in the Vercel project's environment (OPENAI_MODEL is
   optional). Without it the
   endpoint answers 503, and the widget falls back to its call-back form and
   the phone and WhatsApp links, so a visitor is never stuck. */

export const prerender = false;

/* Read per request, as in lead.ts: import.meta.env would only see .env files. */
const apiKey = () => process.env.OPENAI_API_KEY || undefined;

let client: OpenAI | null = null;
let knowledge: Promise<string> | null = null;

/* Built once per server instance from the project collection. */
function getKnowledge(): Promise<string> {
  knowledge ??= getCollection('projects').then((ps) => knowledgeBase(ps.map((p) => ({ data: p.data, body: p.body }))));
  return knowledge;
}

/* Best-effort, per instance, like lead.ts. Each message costs money, so the
   limit is per minute and per hour. */
const HITS = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (HITS.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  hits.push(now);
  HITS.set(ip, hits);
  if (HITS.size > 5000) HITS.clear();
  return hits.filter((t) => now - t < 60_000).length > 12 || hits.length > 120;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, { ok: false, error: 'Expected JSON.' });
  }
  const input = parseInput(body);
  if (typeof input === 'string') return json(422, { ok: false, error: input });

  if (rateLimited(clientAddress ?? 'unknown')) {
    return json(429, { ok: false, error: 'You are sending messages very quickly. Please wait a minute, or call 044 4009 4009.' });
  }

  const key = apiKey();
  if (!key) {
    console.error('[chat] OPENAI_API_KEY is not set');
    return json(503, { ok: false, error: FALLBACK_REPLY });
  }
  client ??= new OpenAI({ apiKey: key, timeout: 45_000, maxRetries: 1 });

  try {
    const model = process.env.OPENAI_MODEL || undefined;
    const response = await client.chat.completions.create(buildRequest(await getKnowledge(), input, model));
    const result = parseReply(response, input);
    const why = unusable(response);
    if (why) console.warn('[chat] no usable reply:', why);
    return json(200, { ok: true, ...result });
  } catch (e) {
    if (e instanceof OpenAI.RateLimitError) console.error('[chat] OpenAI rate limit or quota', e.message);
    else if (e instanceof OpenAI.AuthenticationError) console.error('[chat] bad OPENAI_API_KEY');
    else if (e instanceof OpenAI.APIError) console.error(`[chat] OpenAI API ${e.status}`, e.message);
    else console.error('[chat] failed', e);
    return json(502, { ok: false, error: FALLBACK_REPLY });
  }
};
