/* A stylesheet or script URL with its content's fingerprint on the end:
   /assets/css/site.css → /assets/css/site.css?v=3f9c1a2b.

   vercel.json lets a browser keep /assets/css and /assets/js for ten minutes,
   and a browser that keeps an old stylesheet beside a new script shows a page
   neither version ever was. With the fingerprint in the URL, a changed file
   is a new URL and is fetched at once; an unchanged one keeps its cache.

   Read from public/ at build time (and on every request in dev, so an edit
   shows on reload). A file that cannot be read keeps its plain URL. */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const memo = new Map<string, string>();

export function v(path: string): string {
  if (!path.startsWith('/assets/')) return path;
  if (import.meta.env.PROD && memo.has(path)) return memo.get(path)!;
  let out = path;
  try {
    const body = readFileSync(join(process.cwd(), 'public', path));
    out = `${path}?v=${createHash('sha1').update(body).digest('hex').slice(0, 8)}`;
  } catch {
    /* not on disk here (a server-rendered route at runtime): plain URL */
  }
  memo.set(path, out);
  return out;
}
