// Prepares the hero carousel photos: square crops, two sizes, WebP.
// Put the original photos in public/img/carousel, then run: npm run carousel
// The originals are not deployed (see .gitignore); only public/img/carousel/web is.
import { readdir, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const src = "public/img/carousel";
const out = path.join(src, "web");
const SIZES = [640, 1280];

// Where to centre the square crop (0 = left/top, 1 = right/bottom) and the alt text.
const PHOTOS = {
  "A7404887.jpg": { y: 0.22, alt: "Un invité souriant fait le signe de la victoire à l'entrée de la salle" },
  "A7404938.jpg": { alt: "Un couple pose devant un décor doré de Noël" },
  "A7404966.jpg": { x: 0.5, alt: "Une scène jouée en costumes sur la scène" },
  "A7405245.jpg": { x: 0.55, alt: "Une chanteuse et son chœur en noir sur scène" },
  "A7405684.jpg": { y: 0.3, alt: "Un orateur au pupitre lève son verre" },
  "A7405701.jpg": { y: 0.42, alt: "Un orateur sur scène devant l'écran Au cœur du gospel" },
  "A7405707.jpg": { y: 0.45, alt: "L'orateur sur scène face à la salle" },
  "A7405711.jpg": { alt: "La salle pleine face à la scène" },
  "A7405934.jpg": { alt: "Une chorale en blanc chante devant le public" },
  "DSC08546.jpg": { x: 0.6, alt: "Un bénévole accueille avec la pancarte Ici personne n'est étranger" },
  "DSC08569.jpg": { x: 0.45, alt: "Des invitées autour d'une table haute" },
  "DSC08658.jpg": { alt: "Le public assis, tourné vers la scène" },
  "DSC08752.jpg": { x: 0.55, alt: "Des danseuses en vert et blanc, bras levés" },
  "DSC09062.jpg": { alt: "Quatre invitées en noir posent ensemble" },
};

await mkdir(out, { recursive: true });
const files = (await readdir(src)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
const list = [];
for (const file of files) {
  const opts = PHOTOS[file] ?? {};
  const img = sharp(path.join(src, file), { limitInputPixels: false }).rotate();
  const { width, height } = await img.metadata().then((m) => ((m.orientation ?? 1) >= 5 ? { width: m.height, height: m.width } : m));
  const side = Math.min(width, height);
  const left = Math.round((width - side) * (opts.x ?? 0.5));
  const top = Math.round((height - side) * (opts.y ?? 0.5));
  const base = path.parse(file).name.toLowerCase();
  for (const size of SIZES) {
    await sharp(path.join(src, file), { limitInputPixels: false })
      .rotate()
      .extract({ left, top, width: side, height: side })
      .resize(size, size)
      .webp({ quality: 80 })
      .toFile(path.join(out, `${base}-${size}.webp`));
  }
  list.push({ src: `/img/carousel/web/${base}`, alt: opts.alt ?? "Une photo d'une précédente soirée" });
  console.log("  ", file);
}
await writeFile(
  "src/components/hero/photos.ts",
  `// Written by scripts/carousel-images.mjs. Each photo exists as <src>-640.webp and <src>-1280.webp.\nexport const PHOTOS = ${JSON.stringify(list, null, 2)};\n`,
);
console.log(`${list.length} photos prêtes dans ${out}`);
