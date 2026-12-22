// node mkfont.mjs   →   bodoni-glyphs.json
// Turns the few Bodoni Moda letters the emblem needs (the KJ monogram, the name on the back) into
// three.js typeface outlines, so the bundle carries ~10 KB of glyphs instead of two font files.
// Needs: npm i --no-save opentype.js @expo-google-fonts/bodoni-moda (SIL OFL 1.1, see OFL-BodoniModa.txt)
import opentype from 'opentype.js';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const dir = p => require.resolve('@expo-google-fonts/bodoni-moda/package.json').replace('package.json', p);
function face(file, chars) {
  const font = opentype.loadSync(dir(file));
  const round = Math.round, scale = 100000 / ((font.unitsPerEm || 2048) * 72);
  const glyphs = {};
  for (const ch of new Set(chars)) {
    const g = font.charToGlyph(ch);
    const t = { ha: round(g.advanceWidth * scale), x_min: round((g.xMin || 0) * scale), x_max: round((g.xMax || 0) * scale), o: '' };
    for (const c of g.path.commands) {
      t.o += (c.type === 'C' ? 'b' : c.type.toLowerCase()) + ' ';
      if (c.x !== undefined) t.o += round(c.x * scale) + ' ' + round(c.y * scale) + ' ';
      if (c.x1 !== undefined) t.o += round(c.x1 * scale) + ' ' + round(c.y1 * scale) + ' ';
      if (c.x2 !== undefined) t.o += round(c.x2 * scale) + ' ' + round(c.y2 * scale) + ' ';
    }
    t.o = t.o.trim(); glyphs[ch] = t;
  }
  return { glyphs, familyName: font.names.fontFamily.en, ascender: round(font.ascender * scale), descender: round(font.descender * scale),
    underlinePosition: font.tables.post.underlinePosition, underlineThickness: font.tables.post.underlineThickness,
    boundingBox: { xMin: font.tables.head.xMin, xMax: font.tables.head.xMax, yMin: font.tables.head.yMin, yMax: font.tables.head.yMax }, resolution: 1000 };
}
const out = {
  italic: face('500Medium_Italic/BodoniModa_500Medium_Italic.ttf', 'KJ'),
  caps: face('500Medium/BodoniModa_500Medium.ttf', 'KAMAL JEWELLERS SADAR BAZAR DELHI·'),
};
fs.writeFileSync(new URL('bodoni-glyphs.json', import.meta.url), JSON.stringify(out));
console.log('bodoni-glyphs.json', JSON.stringify(out).length, 'bytes');
