// Puts SVG files from public/ straight into the page, so they can use the site's colours and
// follow light and dark mode. An <img> can't see them. Figures are drawn by figures/make.py.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// src: "/figures/hermite.svg". style: CSS for its size. alt: replaces the description in the file.
export function inlineSvg(src, { style = '', alt = '' } = {}) {
  const file = join(process.cwd(), 'public', src);
  if (!existsSync(file)) throw new Error(`No figure at public${src}. Run: python figures/make.py`);
  const svg = readFileSync(file, 'utf8');
  return svg
    .slice(svg.indexOf('<svg'))
    .trim()
    .replace(/^<svg[^>]*>/, (tag) => {
      if (alt) tag = tag.replace(/ aria-label="[^"]*"/, '').replace('<svg', `<svg aria-label="${escape(alt)}"`);
      const [, , w, h] = tag.match(/viewBox="([^"]+)"/)[1].split(/[ ,]+/).map(Number);
      return tag.replace('<svg', `<svg class="fig" style="--ratio: ${(w / h).toFixed(3)}${style ? `; ${escape(style)}` : ''}"`);
    });
}

// Width over height, from the viewBox.
export function figureRatio(src) {
  const [, , w, h] = inlineSvg(src).match(/viewBox="([^"]+)"/)[1].split(/[ ,]+/).map(Number);
  return w / h;
}

// Markdown: ![What it shows](/figures/hermite.svg)
export function rehypeInlineSvg() {
  const walk = (node) => {
    node.children = node.children?.map((child) => {
      const { src, alt } = child.properties ?? {};
      if (child.tagName === 'img' && /^\/figures\/.+\.svg$/.test(src ?? '')) {
        return { type: 'raw', value: inlineSvg(src, { alt }) };
      }
      walk(child);
      return child;
    });
  };
  return walk;
}
