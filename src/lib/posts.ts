// Helpers for posts: one merged, sorted list of .md and .tex posts, dates, headings and tags.
import { getCollection } from 'astro:content';

export type Post = Awaited<ReturnType<typeof getPosts>>[number];

// All posts, .md and .tex, newest first. Drafts show only in `npm run dev`.
export async function getPosts() {
  const md = (await getCollection('posts')).map((entry) => ({ kind: 'md' as const, entry }));
  const tex = (await getCollection('texPosts')).map((entry) => ({ kind: 'tex' as const, entry }));
  const all = [...md, ...tex].map((p) => ({ ...p, slug: p.entry.id, data: p.entry.data }));
  const twice = all.find((p, i) => all.findIndex((q) => q.slug === p.slug) !== i);
  if (twice) throw new Error(`Two posts are called "${twice.slug}" (.md and .tex). Rename one.`);
  return all
    .filter((p) => import.meta.env.DEV || !p.data.draft)
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf() || b.slug.localeCompare(a.slug));
}

export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export type Heading = { depth: number; slug: string; text: string };

// Section headings of a rendered .tex post, for the table of contents.
export function texHeadings(html: string): Heading[] {
  const out: Heading[] = [];
  const re = /<h([23]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g;
  let m;
  while ((m = re.exec(html))) {
    const text = m[3]
      .replace(/<span class="katex-mathml">[\s\S]*?<\/span>/g, '')
      .replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
    out.push({ depth: Number(m[1]), slug: m[2], text });
  }
  return out;
}

export async function getTags() {
  const counts = new Map<string, number>();
  for (const p of await getPosts()) for (const t of p.data.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
