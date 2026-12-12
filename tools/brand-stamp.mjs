// Update the Medvweb vector logo and icon set from the original bear + lettering.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
const root = new URL("../public/", import.meta.url);
const read = (file) => readFile(new URL(file, root), "utf8");
const out = (file, data) => writeFile(new URL(file, root), data);
const content = (s) => s.replace(/^.*?<title[^>]*>[^<]*<\/title>/s, "").replace(/<\/svg>\s*$/s, "");
const bearSource = content(await read("medvweb-bear.svg"));
// The original yellow path is even-odd: those holes are eyes, ears and nose.
// Fill the outer silhouette first so globe lines cannot show through them.
const path = bearSource.match(/<path[^>]+\sd="([^"]+)"/)?.[1];
const silhouette = path?.split(/\s+(?=[Mm])/)[0];
if (!silhouette?.endsWith(" Z")) throw new Error("Missing closed bear silhouette");
const bear = bearSource.replace("<path", `<path fill="#111110" d="${silhouette}"/><path`);
const letters = content(await read("medvweb-wordmark.svg"));
if (!bear.includes("<path") || !letters.includes("<path")) throw new Error("Missing vector source");

const svg = (viewBox, title, inside, size = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" ${size} role="img" aria-label="${title}"><title>${title}</title>${inside}</svg>\n`;
const gold = "#FFD21A";
const ink = "#111110";
const globe = (detail) => detail
  ? `<g fill="none" stroke="#DDB235" stroke-width="1.08" opacity=".8"><circle cx="32" cy="32" r="29"/><ellipse cx="32" cy="32" rx="18" ry="29"/><ellipse cx="32" cy="32" rx="7.5" ry="29"/><path d="M32 3v58M3 32h58M9 14.8c9 7 37 7 46 0M9 49.2c9-7 37-7 46 0"/></g><g fill="#FFF2AE"><circle cx="16" cy="17.3" r="1.25"/><circle cx="50.8" cy="19.3" r="1.2"/><circle cx="48.5" cy="49.2" r="1.05"/><circle cx="7.6" cy="32" r="1.1"/></g>`
  : `<g fill="none" stroke="#DBAC2B" stroke-width="2.1"><circle cx="32" cy="32" r="28"/><ellipse cx="32" cy="32" rx="17.3" ry="28"/><path d="M4 32h56"/></g>`;
const face = (scale, centerY) => `<g transform="translate(${32-32*scale} ${centerY-32*scale}) scale(${scale})">${bear}</g>`;
const emblem = (detail) => `<circle cx="32" cy="32" r="31" fill="${ink}"/>${globe(detail)}${face(detail ? .78 : .84, 32)}`;
// Keep the tab icon distinct from the larger logo: only the original bear
// on a dark backing, so its gold silhouette stays legible on a light tab.
const icon = svg("0 0 64 64", "Медведь Medvweb", `<rect width="64" height="64" rx="14" fill="${ink}"/>${face(.98,32)}`, 'width="64" height="64"');
const mark = svg("0 0 64 64", "Знак Medvweb: медведь и глобус", emblem(true), 'width="64" height="64"');
const lockup = svg("0 0 460 72", "medvweb.ru", `<g transform="translate(2 4)">${emblem(true)}</g>${letters}`, 'width="460" height="72"');
// Preserve each original vector glyph, including the paw counters in "d"
// and the meridians built into "b". Transform the glyph, not a new font.
const paths = [...letters.matchAll(/<path fill="([^"]+)" fill-rule="evenodd" d="([^"]+)"\s*\/>/g)]
  .map(([, fill, d]) => ({ fill, parts: d.match(/[Mm][^Mm]+/g) }));
const innerGlobe = letters.match(/<g fill="none" stroke="#FFD21A"[^>]*>.*?<\/g>/)?.[0];
if (paths.length !== 3 || !innerGlobe) throw new Error("Missing Medvweb lettering contours");
const glyphs = [
  [0, [8], 30.7], [0, [0, 1], 77.45], [0, [2, 3, 4, 5, 6, 7], 115.3],
  [0, [9], 153.85], [1, [4], 199.85], [1, [0, 1], 244.3],
  [1, [2, 3], 282.8, true], [2, [1], 308.7], [2, [2], 328.35], [2, [0], 357.8],
];
const num = (x) => Number(x.toFixed(3));
const point = (r, a) => [num(32 + r * Math.sin(a)), num(32 + r * Math.cos(a))];
const lettering = glyphs.map(([color, parts, cx, hasGlobe]) => {
  const phi = (cx - 189.1) * .142 / 26.5;
  const [x,y] = point(26.5, phi);
  const {fill, parts: contours} = paths[color];
  return `<g transform="translate(${x} ${y}) rotate(${num(-phi * 180 / Math.PI)}) scale(.142) translate(${-cx} -50)"><path fill="${fill}" fill-rule="evenodd" d="${parts.map(i=>contours[i]).join(' ')}"/>${hasGlobe ? innerGlobe : ''}</g>`;
}).join("");
const start = point(23.1,-.99), end = point(23.1,.99);
const arc = `<g data-domain-arc=""><path fill="none" stroke="${ink}" stroke-width="8.7" stroke-linecap="round" d="M${start.join(' ')}A23.1 23.1 0 0 0 ${end.join(' ')}"/>${lettering}</g>`;
const seal = svg("0 0 64 64", "Печать medvweb.ru", `<circle cx="32" cy="32" r="31" fill="${ink}" stroke="${gold}" stroke-width="1"/>${globe(true)}${face(.64, 27)}${arc}`, 'width="64" height="64"');
const touch = svg("0 0 64 64", "Медведь Medvweb", `<rect width="64" height="64" fill="${ink}"/>${face(.86,32)}`);
const imgs = await Promise.all([16,32,48].map(n => sharp(Buffer.from(icon), {density: 600}).resize(n,n).png().toBuffer()));
const header=Buffer.alloc(6), entries=Buffer.alloc(16*imgs.length);
header.writeUInt16LE(1,2); header.writeUInt16LE(imgs.length,4);
let offset=header.length+entries.length;
imgs.forEach((data,i)=>{
  const o=16*i,n=[16,32,48][i];
  entries[o]=entries[o+1]=n; entries.writeUInt16LE(1,o+4); entries.writeUInt16LE(32,o+6);
  entries.writeUInt32LE(data.length,o+8); entries.writeUInt32LE(offset,o+12);
  offset+=data.length;
});
const touchPng = await sharp(Buffer.from(touch),{density:800}).resize(180,180).png().toBuffer();
await Promise.all([
  out("favicon.svg",icon),out("medvweb-mark.svg",mark),out("medvweb-logo.svg",lockup),out("medvweb-lockup.svg",lockup),
  out("medvweb-domain-arc.svg",svg("0 0 64 64","medvweb.ru",arc)),out("medvweb-seal.svg",seal),out("medvweb-bear-solid.svg",svg("0 0 64 64","Медведь Medvweb",bear)),out("apple-touch-icon.png",touchPng),out("favicon.ico",Buffer.concat([header,entries,...imgs])),
]);
