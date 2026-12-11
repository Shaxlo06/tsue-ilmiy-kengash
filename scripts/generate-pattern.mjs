// Och yashil geometrik (low-poly) teksturani SVG sifatida yaratadi.
// Foydalanish: node scripts/generate-pattern.mjs [width] [height] [out]
// Rasmiy rasm taqdim etilganda public/brand/geo-pattern.svg ni almashtiring.
import { writeFileSync } from "node:fs";
const W = Number(process.argv[2] ?? 1600), H = Number(process.argv[3] ?? 900);
const out = process.argv[4] ?? "public/brand/geo-pattern.svg";
let seed = 2303;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const palette = ["#B9E9A9", "#DDF4D3", "#A3D99B", "#C9EFBC", "#8FCF86", "#E8F7E2", "#6FBF6A", "#329D50"];
const cols = 16, rows = 9, cw = W / cols, ch = H / rows;
const pts = [];
for (let r = 0; r <= rows; r++) {
  pts.push([]);
  for (let c = 0; c <= cols; c++) {
    const edge = r === 0 || c === 0 || r === rows || c === cols;
    pts[r].push([c * cw + (edge ? 0 : (rnd() - 0.5) * cw * 0.8), r * ch + (edge ? 0 : (rnd() - 0.5) * ch * 0.8)]);
  }
}
const tri = [];
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const a = pts[r][c], b = pts[r][c + 1], d = pts[r + 1][c], e = pts[r + 1][c + 1];
  const flip = rnd() > 0.5;
  const t1 = flip ? [a, b, e] : [a, b, d], t2 = flip ? [a, e, d] : [b, e, d];
  for (const t of [t1, t2]) {
    // Diagonal bo'ylab yorug'lik: chap-yuqori och, o'ng-past to'qroq
    const cx = (t[0][0] + t[1][0] + t[2][0]) / 3 / W, cy = (t[0][1] + t[1][1] + t[2][1]) / 3 / H;
    const k = Math.min(palette.length - 1, Math.max(0, Math.floor((cx * 0.6 + cy * 0.4) * 5 + rnd() * 3)));
    tri.push(`<path d="M${t.map((p) => p.map((v) => v.toFixed(1)).join(",")).join("L")}Z" fill="${palette[k]}"/>`);
  }
}
writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">${tri.join("")}</svg>`);
console.log(`Yozildi: ${out} (${tri.length} uchburchak)`);
