// Traces the mascot PNGs into the SVGs the app ships. Run: npm run assets:mascot
// Poster-style art traces best with a light spline pass: the alpha is hard-thresholded
// first so the semi-transparent edge pixels are not traced as pale shapes (the browser
// anti-aliases the vector paths itself), and mild simplification keeps the files small.
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import vtracer from '@visioncortex/vtracer';

const opts = {
  preset: 'poster',
  mode: 'spline',
  hierarchical: 'stacked',
  filterSpeckle: 8,
  colorPrecision: 6,
  layerDifference: 16,
  cornerThreshold: 60,
  lengthThreshold: 2.5,
  spliceThreshold: 45,
  simplify: 0.6,
  pathPrecision: 2,
  optimize: 1,
};

const dir = new URL('../src/brand/mascot/', import.meta.url);
for (const name of ['happy-cute', 'happy-puppy', 'puppy-hi']) {
  const { data, info } = await sharp(readFileSync(new URL(`${name}.png`, dir)))
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] > 127 ? 255 : 0;
  const svg = vtracer.convertPixels(data, info.width, info.height, opts);
  writeFileSync(new URL(`${name}.svg`, dir), svg);
  console.log(`${name}.svg ${(svg.length / 1024).toFixed(1)} KB`);
}
