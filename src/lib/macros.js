// Reads src/macros.tex once and hands the macros to KaTeX.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MACROS_PATH = fileURLToPath(new URL('../macros.tex', import.meta.url));

export function macrosSource() {
  return readFileSync(MACROS_PATH, 'utf8');
}

// \newcommand{\name}[n]{body}  ->  { "\\name": "body" }  (KaTeX understands #1, #2 directly)
export function katexMacros() {
  const out = {};
  const re = /\\(?:re)?newcommand\s*\{?\s*(\\[A-Za-z]+)\s*\}?\s*(?:\[\d\])?\s*\{/g;
  const src = macrosSource().replace(/%.*$/gm, '');
  let m;
  while ((m = re.exec(src))) {
    let depth = 1, i = re.lastIndex;
    for (; i < src.length && depth > 0; i++) {
      if (src[i] === '\\') { i++; continue; }
      if (src[i] === '{') depth++;
      else if (src[i] === '}') depth--;
    }
    out[m[1]] = src.slice(re.lastIndex, i - 1);
    re.lastIndex = i;
  }
  return out;
}
