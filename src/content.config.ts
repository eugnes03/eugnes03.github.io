import { defineCollection, z } from 'astro:content';
import { glob, type Loader } from 'astro/loaders';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { splitFrontmatter, texToHtml } from './lib/tex.js';

const POSTS_DIR = 'src/content/posts';

const postSchema = z.object({
  title: z.string(),
  date: z.coerce.date(),
  description: z.string().optional(),
  tags: z.array(z.string()).default([]),
  draft: z.boolean().default(false),
  figure: z.string().optional(), // a name from public/figures, shown in lists and on the home page
});

// .tex posts: every file in src/content/posts ending in .tex, converted with Pandoc.
function texPosts(): Loader {
  return {
    name: 'tex-posts',
    load: async ({ store, parseData, generateDigest, watcher, logger }) => {
      const sync = async () => {
        const entries = [];
        const files = (await readdir(POSTS_DIR)).filter((f) => f.endsWith('.tex'));
        for (const file of files) {
          const source = await readFile(join(POSTS_DIR, file), 'utf8');
          const { data, body } = splitFrontmatter(source);
          const id = file.replace(/\.tex$/, '');
          // `watcher` only exists in `npm run dev`: warn there, stop the build otherwise.
          const problem = (message: string) => {
            if (!watcher) throw new Error(message);
            logger.warn(`${file}: ${message}`);
          };
          try {
            const parsed = await parseData({ id, data });
            entries.push({
              id,
              data: parsed,
              filePath: join(POSTS_DIR, file),
              digest: generateDigest(source),
              rendered: { html: texToHtml(body, problem) },
            });
          } catch (e) {
            throw new Error(`${file}: ${(e as Error).message}`);
          }
        }
        // Swap everything in at once, so a post that fails leaves the others in place.
        store.clear();
        for (const entry of entries) store.set(entry);
      };
      await sync();
      const resync = (path: string) => {
        if (/\.tex$|\/public\/figures\/.+\.svg$/.test(path)) sync().catch((e: Error) => logger.error(e.message));
      };
      for (const event of ['add', 'change', 'unlink'] as const) watcher?.on(event, resync);
    },
  };
}

export const collections = {
  posts: defineCollection({ loader: glob({ pattern: '**/*.md', base: POSTS_DIR }), schema: postSchema }),
  texPosts: defineCollection({ loader: texPosts(), schema: postSchema }),
  projects: defineCollection({
    loader: glob({ pattern: '**/*.md', base: 'src/content/projects' }),
    schema: z.object({
      title: z.string(),
      kind: z.enum(['paper', 'software']),
      summary: z.string(),
      year: z.string().optional(),
      pdf: z.string().optional(),
      repo: z.string().url().optional(),
      link: z.string().url().optional(),
      status: z.string().optional(),
      figure: z.string().optional(),
      order: z.number().default(100),
      featured: z.boolean().default(false),
    }),
  }),
  pages: defineCollection({ loader: glob({ pattern: '**/*.md', base: 'src/content/pages' }) }),
};
