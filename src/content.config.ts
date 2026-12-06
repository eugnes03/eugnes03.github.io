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
});

// .tex posts: every file in src/content/posts ending in .tex, converted with Pandoc.
function texPosts(): Loader {
  return {
    name: 'tex-posts',
    load: async ({ store, parseData, generateDigest, watcher, logger }) => {
      const sync = async () => {
        store.clear();
        const files = (await readdir(POSTS_DIR)).filter((f) => f.endsWith('.tex'));
        for (const file of files) {
          const source = await readFile(join(POSTS_DIR, file), 'utf8');
          const { data, body } = splitFrontmatter(source);
          const id = file.replace(/\.tex$/, '');
          try {
            const parsed = await parseData({ id, data });
            store.set({
              id,
              data: parsed,
              filePath: join(POSTS_DIR, file),
              digest: generateDigest(source),
              rendered: { html: texToHtml(body) },
            });
          } catch (e) {
            logger.error(`${file}: ${(e as Error).message}`);
            throw e;
          }
        }
      };
      await sync();
      watcher?.on('change', (path) => { if (path.endsWith('.tex')) sync(); });
      watcher?.on('add', (path) => { if (path.endsWith('.tex')) sync(); });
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
      order: z.number().default(100),
      featured: z.boolean().default(false),
    }),
  }),
  pages: defineCollection({ loader: glob({ pattern: '**/*.md', base: 'src/content/pages' }) }),
};
