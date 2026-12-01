// Découpe les planches de personnages (art/sheets/sheet-XX.png) en portraits individuels
// et les écrit dans src/assets/characters/<id>.webp, au format 3:4 attendu par le jeu.
//
// Usage : npm run portraits            → toutes les planches présentes
//         npm run portraits sheet-03   → une seule planche
import sharp from 'sharp';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const SHEETS_DIR = new URL('art/sheets/', ROOT);
const OUT_DIR = new URL('src/assets/characters/', ROOT);
const WIDTH = 480;
const HEIGHT = 640;
/** Marge retirée de chaque côté d'une case (en % de sa taille) pour enlever les gouttières */
const INSET = 0.025;

const sheets = JSON.parse(await readFile(new URL('art/sheets.json', ROOT), 'utf8'));
const only = process.argv[2];
const files = await readdir(SHEETS_DIR).catch(() => []);
await mkdir(OUT_DIR, { recursive: true });

let done = 0;
for (const sheet of sheets) {
  if (only && sheet.name !== only) continue;
  const file = files.find((f) => /\.(png|jpe?g|webp)$/i.test(f) && f.replace(/\.\w+$/, '') === sheet.name);
  if (!file) {
    console.log(`·  ${sheet.name} : pas d'image dans art/sheets/, ignorée`);
    continue;
  }
  const path = fileURLToPath(new URL(file, SHEETS_DIR));
  const { width, height } = await sharp(path).metadata();
  const cw = width / sheet.cols;
  const ch = height / sheet.rows;
  for (const [i, id] of sheet.ids.entries()) {
    const col = i % sheet.cols;
    const row = Math.floor(i / sheet.cols);
    const region = {
      left: Math.round(col * cw + cw * INSET),
      top: Math.round(row * ch + ch * INSET),
      width: Math.round(cw * (1 - 2 * INSET)),
      height: Math.round(ch * (1 - 2 * INSET)),
    };
    await sharp(path)
      .extract(region)
      .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'top' })
      .webp({ quality: 82 })
      .toFile(fileURLToPath(new URL(`${id}.webp`, OUT_DIR)));
    done++;
  }
  console.log(`✓  ${sheet.name} (${width}×${height}) → ${sheet.ids.join(', ')}`);
}

if (only && !sheets.some((s) => s.name === only)) {
  console.error(`Planche inconnue : ${only} (voir art/sheets.json)`);
  process.exit(1);
}
console.log(`\n${done} portrait(s) écrit(s) dans src/assets/characters/`);
