// Reading aids on post pages: sidenotes, theorem previews and formulas that fit the screen. Styles live in src/styles/post.css.

const WIDE = '(min-width: 72rem)';

// Footnotes: copy each one into the text at its reference, where it floats into the right margin
// (src/styles/post.css). On narrow screens,
// tapping the number opens the note under the line instead of jumping to the end.
function setupSidenotes() {
  const article = document.querySelector<HTMLElement>('.post');
  const body = document.querySelector<HTMLElement>('.post-body');
  if (!article || !body) return;
  const refs = [...body.querySelectorAll<HTMLAnchorElement>('a.footnote-ref, a[data-footnote-ref]')];
  if (!refs.length) return;

  const notes = refs.map((ref, i) => {
    const source = document.getElementById(decodeURIComponent(ref.hash.slice(1)));
    const note = document.createElement('span');
    note.className = 'sidenote';
    note.setAttribute('aria-hidden', 'true');
    if (source) {
      // A <p> can't stand inside a paragraph, so unwrap it.
      note.innerHTML = source.innerHTML.replace(/<p>/g, '').replace(/<\/p>/g, ' ');
      note.querySelectorAll('a.footnote-back, a[data-footnote-backref]').forEach((a) => a.remove());
    }
    const num = document.createElement('span');
    num.className = 'sidenote-num';
    num.textContent = String(i + 1);
    note.prepend(num);
    ref.closest('sup, a')?.after(note);
    return { ref, note };
  });
  article.classList.add('has-sidenotes');

  const wide = matchMedia(WIDE);
  for (const { ref, note } of notes) {
    ref.addEventListener('click', (e) => {
      if (wide.matches) return;
      e.preventDefault();
      const block = ref.closest('p, li, div.thm') ?? ref;
      const next = block.nextElementSibling as HTMLElement | null;
      if (next?.classList.contains('note-inline') && next.dataset.for === ref.hash) { next.remove(); return; }
      const inline = document.createElement('div');
      inline.className = 'note-inline';
      inline.dataset.for = ref.hash;
      inline.innerHTML = note.innerHTML;
      block.after(inline);
    });
  }
}

// Theorem references: hover or focus "Theorem 3" to read it without scrolling away.
function setupPreviews() {
  let card: HTMLElement | null = null;
  const hide = () => { card?.remove(); card = null; };

  for (const a of document.querySelectorAll<HTMLAnchorElement>('.post-body a[href^="#thm-"]')) {
    const target = document.getElementById(a.hash.slice(1));
    if (!target) continue;
    const show = () => {
      if (!matchMedia('(hover: hover)').matches) return;
      hide();
      card = document.createElement('div');
      card.className = 'thm-preview';
      card.setAttribute('role', 'tooltip');
      card.append(target.cloneNode(true));
      card.querySelector('[id]')?.removeAttribute('id');
      document.body.append(card);
      card.classList.toggle('cut', card.scrollHeight > card.clientHeight);
      const r = a.getBoundingClientRect();
      const w = card.offsetWidth, h = card.offsetHeight;
      const left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12);
      const above = r.top - h - 10 > 0;
      card.style.left = `${left + scrollX}px`;
      card.style.top = `${(above ? r.top - h - 10 : r.bottom + 10) + scrollY}px`;
    };
    a.addEventListener('mouseenter', show);
    a.addEventListener('focus', show);
    a.addEventListener('mouseleave', hide);
    a.addEventListener('blur', hide);
  }
  document.addEventListener('astro:before-swap', hide, { once: true });
}

// Formulas wider than the text, so nothing scrolls sideways. A little too wide: make it smaller.
// Much too wide: first break the line after a relation or an operator, as TeX does in running text.
function fitFormulas() {
  for (const box of document.querySelectorAll<HTMLElement>('.prose .katex-display')) {
    const ratio = () => Math.min(1, box.clientWidth / box.scrollWidth);
    box.style.fontSize = '';
    box.classList.remove('broken');
    if (ratio() < 0.8) box.classList.add('broken');
    if (ratio() < 1) box.style.fontSize = `${Math.floor(ratio() * 990) / 1000}em`;
  }
}
let fitting = 0;
addEventListener('resize', () => {
  cancelAnimationFrame(fitting);
  fitting = requestAnimationFrame(fitFormulas);
});

document.addEventListener('astro:page-load', () => {
  fitFormulas();
  document.fonts.ready.then(fitFormulas);
  setupSidenotes();
  setupPreviews();
});
