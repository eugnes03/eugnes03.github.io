// Turns a .tex post into HTML: YAML header, theorem environments, Pandoc, then KaTeX.
// Anything that would come out wrong on the page is reported through `problem`: it stops the
// build, and prints a warning in `npm run dev`.
import { spawnSync } from 'node:child_process';
import { parse as parseYaml } from 'yaml';
import katex from 'katex';
import { katexMacros, macrosSource } from './macros.js';
import { inlineSvg } from './svg.js';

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

// Code is set aside first, so nothing below can touch it. Comments are dropped after that.
function setAsideCode(body) {
  const code = [];
  const text = body.replace(
    /\\begin\{(verbatim|lstlisting)\*?\}[\s\S]*?\\end\{\1\*?\}|\\verb\*?([^A-Za-z\s*])[^\n]*?\2/g,
    (all) => `ZZCODE${code.push(all) - 1}ZZ`,
  )
    .replace(/^[ \t]*%.*(?:\n|$)/gm, '')
    .replace(/(^|[^\\])((?:\\\\)*)%.*$/gm, '$1$2');
  const restore = (s) => s.replace(/ZZCODE(\d+)ZZ/g, (_, i) => code[Number(i)]);
  return { text, restore };
}

// "straight quotes" in text become LaTeX quotes, so Pandoc curls them the right way. Math is skipped.
const curlQuotes = (tex) =>
  tex.replace(
    /\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\])*\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|"/g,
    (m, i) => (m !== '"' ? m : /[\s([{~\u2013\u2014]/.test(tex[i - 1] ?? ' ') ? '``' : "''"),
  );

// Replaces theorem environments with plain-text markers Pandoc passes through untouched.
function markEnvironments(body, problem) {
  let out = '', last = 0, counter = 0;
  const stack = [], labels = {}, anchors = new Set();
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
      if (open?.env !== env) problem(`\\end{${env}} has no matching \\begin{${env}}`);
      if (open && open.n) {
        // A \label inside this environment points at its number.
        const inner = out.slice(open.start);
        const lm = inner.match(/\\label\{([^}]+)\}/);
        if (lm) {
          const anchor = slugLabel(lm[1]);
          if (anchors.has(anchor)) problem(`\\label{${lm[1]}} clashes with another label`);
          anchors.add(anchor);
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
  if (stack.length) problem(`\\begin{${stack.at(-1).env}} is never closed`);
  return curlQuotes(out).replace(/\\ref\{([^}]+)\}/g, (all, key) =>
    labels[key] ? `ZZREF-${slugLabel(key)}-${labels[key]}ZZ` : all,
  );
}

const slugLabel = (s) => s.replace(/[^A-Za-z0-9]+/g, 'x');

// Pandoc says nothing about LaTeX it doesn't know, it just leaves it out. These are harmless.
const LAYOUT = /^\\(?:noindent|[vh]space|[vh]fill|(?:small|med|big)skip|newpage|clearpage|centering|label|protect)\b/;

function runPandoc(tex, problem) {
  const r = spawnSync(
    'pandoc',
    ['--from=latex', '--to=html5', '--verbose', '--mathjax', '--wrap=none', '--shift-heading-level-by=1'],
    { input: tex, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  if (r.error) {
    const msg = 'Pandoc was not found. Install it (brew install pandoc) to build .tex posts.';
    if (process.env.CI) throw new Error(msg);
    return `<p class="build-note">${msg}</p>`;
  }
  if (r.status !== 0) throw new Error(`Pandoc failed:\n${r.stderr}`);
  for (const [, skipped] of r.stderr.matchAll(/Skipped '([^']+)/g)) {
    if (!LAYOUT.test(skipped)) problem(`Pandoc left out ${skipped.trim().slice(0, 60)}`);
  }
  if (tex.includes('\\cite')) problem('\\cite is not supported, write the reference as a link or footnote');
  return r.stdout;
}

const unescape = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

function renderMath(html, problem) {
  const macros = katexMacros();
  const render = (source, displayMode) => {
    const tex = unescape(source).replace(/\\label\{[^}]*\}/g, '');
    const options = { displayMode, macros, strict: 'ignore' };
    try {
      return katex.renderToString(tex, options);
    } catch (e) {
      problem(e.message);
      return katex.renderToString(tex, { ...options, throwOnError: false });
    }
  };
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

// A \ref or \eqref that points at nothing would print as "[name]".
function checkRefs(html, problem) {
  for (const [, key] of html.matchAll(/data-reference="([^"]*)"/g)) {
    problem(`\\ref{${key}} points at nothing. Labels work inside theorems and figures`);
  }
  return html;
}

const stop = (message) => { throw new Error(message); };

// \includegraphics{figures/x.svg} becomes the drawing itself, see svg.js.
function inlineFigures(html, problem) {
  return html.replace(/<img src="(\/figures\/[^"]+\.svg)"([^>]*)>/g, (img, src, rest) => {
    const style = rest.match(/style="([^"]*)"/)?.[1];
    try {
      return inlineSvg(src, { style });
    } catch (e) {
      problem(e.message);
      return img;
    }
  });
}

// Captions get "Figure 1." and \ref{...} to a \label inside a figure prints its number.
function numberFigures(html) {
  const numbers = {};
  let n = 0;
  html = html.replace(/<figure(?: id="([^"]*)")?[^>]*>[\s\S]*?<\/figure>/g, (figure, id) => {
    if (!figure.includes('<figcaption')) return figure;
    if (figure.includes('ZZMARGINZZ')) figure = figure.replace('<figure', '<figure class="in-margin"').replaceAll('ZZMARGINZZ', '');
    n++;
    if (id) numbers[id] = n;
    return figure.replace(/<figcaption[^>]*>/, (tag) => `${tag}<b>Figure ${n}.</b> `);
  });
  return html.replace(/<a href="#[^"]*"[^>]*data-reference="([^"]*)"[^>]*>[^<]*<\/a>/g, (a, id) =>
    numbers[id] ? `<a href="#${id}">${numbers[id]}</a>` : a,
  );
}

export function texToHtml(body, problem = stop) {
  const { text: source, restore } = setAsideCode(body);
  // Margin figures travel through Pandoc as ordinary figures, with a mark in the caption.
  const text = source.replace(/\\begin\{marginfigure\}([\s\S]*?)\\end\{marginfigure\}/g, (_, inner) => {
    if (!inner.includes('\\caption{')) problem('a marginfigure needs a \\caption');
    return `\\begin{figure}${inner.replace('\\caption{', '\\caption{ZZMARGINZZ')}\\end{figure}`;
  });
  const tex = `${macrosSource()}\n${restore(markEnvironments(text, problem))}`;
  const html = finishEnvironments(renderMath(runPandoc(tex, problem), problem));
  return checkRefs(numberFigures(inlineFigures(fixImages(html), problem)), problem);
}
