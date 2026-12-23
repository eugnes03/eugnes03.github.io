// Everything that names you or links out lives here.
export const SITE = {
  name: 'Eugen Nesbakken',
  description: 'Mathematics, probability and quantitative research. Notes, essays and projects by Eugen Nesbakken.',
  email: 'eugnes03@bu.edu',
  github: 'https://github.com/eugnes03',
  linkedin: 'https://linkedin.com/in/eugnes',
};

export const NAV = [
  { href: '/writing/', label: 'Writing' },
  { href: '/figures/', label: 'Figures' },
  { href: '/work/', label: 'Work' },
  { href: '/about/', label: 'About' },
  { href: '/cv/', label: 'CV' },
];

// "category-theory" -> "Category theory". Add exceptions here if a tag needs special casing.
const TAG_LABELS: Record<string, string> = {};
export const tagLabel = (tag: string) =>
  TAG_LABELS[tag] ?? (tag.charAt(0).toUpperCase() + tag.slice(1)).replace(/-/g, ' ');
