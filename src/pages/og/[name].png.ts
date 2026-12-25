// The picture LinkedIn, Slack and iMessage show with a link: one per post with a figure, 1200 x 630,
// drawn from the same SVG as the post. Pages without a figure use home.png.
import sharp from 'sharp';
import { getPosts } from '../../lib/posts';
import { inlineSvg } from '../../lib/svg.js';

const W = 1200, H = 630, PAD = 80;

export async function getStaticPaths() {
  const posts = (await getPosts()).filter((p) => p.data.figure);
  return [
    { params: { name: 'home' }, props: { figure: 'eigenvalues' } },
    ...posts.map((p) => ({ params: { name: p.slug }, props: { figure: p.data.figure } })),
  ];
}

export async function GET({ props }: { props: { figure: string } }) {
  // Outside the page there are no CSS variables, so use the colour written next to each one.
  const svg = inlineSvg(`/figures/${props.figure}.svg`).replace(/var\([^,()]+, *([^()]+)\)/g, '$1');
  const page = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" fill="#fcfdff"/>
    ${svg.replace('<svg', `<svg x="${PAD}" y="${PAD}" width="${W - 2 * PAD}" height="${H - 2 * PAD}"`)}</svg>`;
  const png = await sharp(Buffer.from(page)).resize(W, H).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
