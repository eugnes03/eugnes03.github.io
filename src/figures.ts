// The figures page, in order. Figures that share a `row` stand side by side at the same height.
// `file` is a name from public/figures, `href` the page it belongs to.
export const FIGURES = [
  { row: 1, file: 'eigenvalues', title: 'Eigenvalues of a Brownian motion on U(12)', from: 'Brownian Motion on the Unitary Group', href: '/files/brownian-motion-unitary-group.pdf' },
  { row: 2, file: 'sphere', title: 'Brownian motion on SO(3), as a wandering frame', from: 'Three axes, one random rotation' },
  { row: 2, file: 'haar', title: 'The law on U(1) relaxing to Haar measure', from: 'Time runs inward from the spike' },
  { row: 3, file: 'hermite', title: 'Hermite polynomials, degree 1 to 5', from: 'The Wiener Chaos Decomposition', href: '/writing/wiener-chaos-fourier-analogy/' },
  { row: 3, file: 'stirling', title: 'Sums of exponentials approaching the Gaussian', from: 'Stirling’s formula', href: '/writing/stirlings-formula/' },
  { row: 4, file: 'product', title: 'A product', from: 'Universal Properties', href: '/writing/universal-properties/' },
  { row: 4, file: 'failed-product', title: 'Not a product', from: 'Universal Properties', href: '/writing/universal-properties/' },
  { row: 4, file: 'free-group', title: 'A free group', from: 'Universal Properties', href: '/writing/universal-properties/' },
];
