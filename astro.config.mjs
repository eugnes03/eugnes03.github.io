import { defineConfig } from 'astro/config';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { katexMacros } from './src/lib/macros.js';
import { rehypeInlineSvg } from './src/lib/svg.js';

// Site settings. Math in Markdown goes through remark-math and KaTeX, with the macros from src/macros.tex.
export default defineConfig({
  site: 'https://eugnes03.github.io',
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [[rehypeKatex, { macros: katexMacros(), throwOnError: false }], rehypeInlineSvg],
  },
});
