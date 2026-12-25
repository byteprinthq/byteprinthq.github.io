// The drawn worlds of the theme Roost as pictures for the site: node tools/draw.mjs. Reads worlds.json, writes art/worlds/<name>-wide.svg and -narrow.svg and the colours of each sky.
import fs from 'node:fs'; import path from 'node:path'; import { world } from './worlds.mjs';
const root = path.join(import.meta.dirname, '..'), css = fs.readFileSync(path.join(root, 'tools/colours.css'), 'utf8'), PAGE = '#1c1c2f', NIGHT = '#1c1c33';
// Mixing in oklab, as the panel does with color-mix, so that every browser and every picture program shows the same colours
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), gam = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const lab = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const hex = ([L, a, b]) => { const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
  return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((v) => Math.round(Math.min(1, Math.max(0, gam(v))) * 255).toString(16).padStart(2, '0')).join(''); };
const mix = (one, part, two) => { const [a, b] = [lab(one), lab(two)]; return hex(a.map((v, i) => v * part + b[i] * (1 - part))); };
const plan = JSON.parse(fs.readFileSync(path.join(root, 'worlds.json'), 'utf8')), skies = {}, out = path.join(root, 'art/worlds'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
for (const [name, what] of Object.entries(plan)) {
  const [scene, seed = ''] = what.split(':'), block = css.split(`[data-scene='${scene}'] {`)[1].split('}')[0], w = (k) => block.match(new RegExp(`--w-${k}: var\\([^,]+, (#[0-9a-f]{6})\\)`))[1];
  const sky = mix(NIGHT, 0.61, w('sky')), near = mix(NIGHT, 0.46, w('near')), ink = { life: mix(near, 0.45, w('life')), sun: mix(sky, 0.25, w('sun')), lamp: w('lamp') };
  const colour = (i) => (typeof i === 'number' ? mix(near, i / 100, sky) : ink[i]);
  // Under the earth the header is the rock above, not the air of the cave
  const cave = scene === 'cavern', above = cave ? colour(62) : sky, air = cave ? (wide) => `<path d="M0 0H${wide}V360H0z" fill="${sky}"/>` : () => '';
  skies[name] = { sky: above, edge: mix(above, 0.62, '#8d8bb0'), near };
  for (const [size, wide] of [['wide', 2200], ['narrow', 640]]) {
    // The ground in front has the colour of the page: the page begins under the earth of its world
    let ground = `M0 372`; const step = scene === 'blocks' ? 22 : 10, high = (x) => 344 + Math.sin(x / 171 + 1) * 5 + Math.sin(x / 67) * 3;
    for (let x = 0; x <= wide; x += step) ground += scene === 'blocks' ? `V${Math.round(high(x) / 6) * 6}h${step}` : `L${x} ${high(x).toFixed(1)}`;
    ground += `L${wide + 30} ${high(wide).toFixed(1)}V372z`;
    const shapes = world(scene, name + seed, wide).map(({ d, ink: i, see = 1, line }) => `<path d="${d}"${see < 1 ? ` opacity="${see}"` : ''} ${line ? `fill="none" stroke="${colour(i)}" stroke-width="${line}"` : `fill="${colour(i)}"`}/>`).join('');
    fs.writeFileSync(path.join(out, `${name}-${size}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -40 ${wide} 400" preserveAspectRatio="xMidYMax slice">${air(wide)}${shapes}<path d="${ground}" fill="${PAGE}"/></svg>`);
  }
}
fs.writeFileSync(path.join(out, 'skies.json'), JSON.stringify(skies, null, 1)); console.log(Object.keys(skies).length, 'worlds');
