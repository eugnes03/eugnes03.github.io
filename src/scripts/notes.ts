// Reading aids on post pages: sidenotes and theorem previews. Styles live in src/styles/post.css.

const WIDE = '(min-width: 82rem)';

// Footnotes: copy each one next to its reference in the right margin. On narrow screens,
// tapping the number opens the note under the line instead of jumping to the end.
function setupSidenotes() {
  const article = document.querySelector<HTMLElement>('.post');
  const body = document.querySelector<HTMLElement>('.post-body');
  if (!article || !body) return;
  const refs = [...body.querySelectorAll<HTMLAnchorElement>('a.footnote-ref, a[data-footnote-ref]')];
  if (!refs.length) return;

  const notes = refs.map((ref, i) => {
    const source = document.getElementById(decodeURIComponent(ref.hash.slice(1)));
    const note = document.createElement('aside');
    note.className = 'sidenote';
    note.setAttribute('aria-hidden', 'true');
    if (source) {
      note.innerHTML = source.innerHTML;
      note.querySelectorAll('a.footnote-back, a[data-footnote-backref]').forEach((a) => a.remove());
    }
    const num = document.createElement('span');
    num.className = 'sidenote-num';
    num.textContent = String(i + 1);
    (note.querySelector('p') ?? note).prepend(num);
    body.appendChild(note);
    return { ref, note };
  });
  article.classList.add('has-sidenotes');

  // Line each note up with its reference, pushing it down if the one above is in the way.
  const place = () => {
    const base = body.getBoundingClientRect().top;
    let floor = 0;
    for (const { ref, note } of notes) {
      const top = Math.max(ref.getBoundingClientRect().top - base, floor);
      note.style.top = `${top}px`;
      floor = top + note.offsetHeight + 14;
    }
  };
  place();
  document.fonts?.ready.then(place);
  new ResizeObserver(place).observe(body);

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

document.addEventListener('astro:page-load', () => {
  setupSidenotes();
  setupPreviews();
});
