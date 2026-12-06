// Turns a .tex post into HTML: YAML header, theorem environments, Pandoc, then KaTeX.
import { spawnSync } from 'node:child_process';
import { parse as parseYaml } from 'yaml';
import katex from 'katex';
import { katexMacros, macrosSource } from './macros.js';

// Environment name -> printed head and the Organon mark it carries.
const ENVS = {
  definition: ['Definition', 'square'],
  theorem: ['Theorem', 'circle'],
  lemma: ['Lemma', 'circle'],
  proposition: ['Proposition', 'circle'],
  corollary: ['Corollary', 'circle'],
  conjecture: ['Conjecture', 'circle'],
  example: ['Example', 'diamond'],
  exercise: ['Exercise', 'diamond'],
  remark: ['Remark', 'diamond'],
  proof: ['Proof', null],
};
const ENV_RE = new RegExp(
  String.raw`\\(begin|end)\{(${Object.keys(ENVS).join('|')})\*?\}`,
  'g',
);

export function splitFrontmatter(source) {
  const m = source.match(/^\s*---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: source };
  return { data: parseYaml(m[1]) ?? {}, body: source.slice(m[0].length) };
}

// Reads an optional [name] right after \begin{env}, allowing nested brackets and braces.
function readOptional(src, i) {
  let j = i;
  while (src[j] === ' ') j++;
  if (src[j] !== '[') return null;
  let depth = 0;
  for (let k = j; k < src.length; k++) {
    if (src[k] === '\\') { k++; continue; }
    if (src[k] === '[' || src[k] === '{') depth++;
    else if (src[k] === ']' || src[k] === '}') {
      depth--;
      if (depth === 0) return { text: src.slice(j + 1, k), end: k + 1 };
    }
  }
  return null;
}

// Replaces theorem environments with plain-text markers Pandoc passes through untouched.
function markEnvironments(body) {
  let out = '', last = 0, counter = 0;
  const stack = [], labels = {};
  ENV_RE.lastIndex = 0;
  let m;
  while ((m = ENV_RE.exec(body))) {
    out += body.slice(last, m.index);
    const [, kind, env] = m;
    if (kind === 'begin') {
      const n = env === 'proof' ? '' : String(++counter);
      const opt = readOptional(body, ENV_RE.lastIndex);
      if (opt) ENV_RE.lastIndex = opt.end;
      stack.push({ env, n, start: out.length });
      out += `\n\nZZBEGIN-${env}-${n}ZZ\n\n`;
      if (opt) out += `ZZNAMEOPEN ${opt.text} ZZNAMECLOSE\n\n`;
    } else {
      const open = stack.pop();
      if (open && open.n) {
        // A \label inside this environment points at its number.
        const inner = out.slice(open.start);
        const lm = inner.match(/\\label\{([^}]+)\}/);
        if (lm) {
          labels[lm[1]] = open.n;
          out = out.slice(0, open.start) + inner.replace(lm[0], '').replace(
            `ZZBEGIN-${open.env}-${open.n}ZZ`,
            `ZZBEGIN-${open.env}-${open.n}-${slugLabel(lm[1])}ZZ`,
          );
        }
      }
      out += `\n\nZZEND-${env}ZZ\n\n`;
    }
    last = ENV_RE.lastIndex;
  }
  out += body.slice(last);
  // "straight quotes" in text become LaTeX quotes, so Pandoc curls them the right way.
  out = out.replace(/(^|[\s(])"([^"\n$]+)"/g, "$1``$2''");
  return out.replace(/\\ref\{([^}]+)\}/g, (all, key) =>
    labels[key] ? `ZZREF-${slugLabel(key)}-${labels[key]}ZZ` : all,
  );
}

const slugLabel = (s) => s.replace(/[^A-Za-z0-9]+/g, 'x');

function runPandoc(tex) {
  const r = spawnSync(
    'pandoc',
    ['--from=latex', '--to=html5', '--mathjax', '--wrap=none', '--shift-heading-level-by=1'],
    { input: tex, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  if (r.error) {
    const msg = 'Pandoc was not found. Install it (brew install pandoc) to build .tex posts.';
    if (process.env.CI) throw new Error(msg);
    return `<p class="build-note">${msg}</p>`;
  }
  if (r.status !== 0) throw new Error(`Pandoc failed:\n${r.stderr}`);
  return r.stdout;
}

const unescape = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

function renderMath(html) {
  const macros = katexMacros();
  const render = (tex, displayMode) =>
    katex.renderToString(unescape(tex).replace(/\\label\{[^}]*\}/g, ''), {
      displayMode, macros, throwOnError: false, strict: 'ignore',
    });
  return html
    .replace(/<span class="math display">\\\[([\s\S]*?)\\\]<\/span>/g, (_, t) => render(t, true))
    .replace(/<span class="math inline">\\\(([\s\S]*?)\\\)<\/span>/g, (_, t) => render(t, false));
}

function finishEnvironments(html) {
  html = html.replace(
    /<p>ZZBEGIN-(\w+)-(\d*)(?:-(\w+))?ZZ<\/p>\s*(?:<p>ZZNAMEOPEN\s*([\s\S]*?)\s*ZZNAMECLOSE<\/p>\s*)?(<p>)?/g,
    (_, env, n, label, name, p) => {
      const [title, mark] = ENVS[env];
      const id = label ? ` id="thm-${label}"` : '';
      const markHtml = mark ? `<span class="mark mark-${mark}" aria-hidden="true"></span>` : '';
      const head = env === 'proof'
        ? `<span class="thm-head thm-head-proof">${name ? `Proof (${name})` : 'Proof'}.</span>`
        : `<span class="thm-head">${markHtml}<b>${title} ${n}</b>${name ? ` (${name})` : ''}.</span>`;
      const open = `<div class="thm thm-${env}"${id}>`;
      return p ? `${open}<p>${head} ` : `${open}<p class="thm-solo">${head}</p>`;
    },
  );
  const qed = '<span class="qed" aria-hidden="true"></span>';
  html = html.replace(/<\/p>\s*<p>ZZEND-proofZZ<\/p>/g, ` ${qed}</p></div>`);
  html = html.replace(/<p>ZZEND-proofZZ<\/p>/g, `<p class="thm-solo">${qed}</p></div>`);
  html = html.replace(/<p>ZZEND-\w+ZZ<\/p>/g, '</div>');
  return html.replace(/ZZREF-(\w+)-(\d+)ZZ/g, '<a href="#thm-$1">$2</a>');
}

// Images are referenced relative to public/, e.g. \includegraphics{images/tikz/x.png}.
const fixImages = (html) =>
  html.replace(/<img src="(?!\/|https?:)([^"]+)"/g, '<img src="/$1"');

export function texToHtml(body) {
  const tex = `${macrosSource()}\n${markEnvironments(body)}`;
  return fixImages(finishEnvironments(renderMath(runPandoc(tex))));
}
