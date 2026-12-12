// Draws the app icons (Pip on teal) and saves them as PNG files in public/icons.
// Run with: node scripts/make-icons.mjs   (uses the Playwright browser already used for tests)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const pip = `
  <path d="M60 30c-2-12-12-18-22-14 8 1 14 6 16 14" fill="#57c08e"/>
  <path d="M60 30c4-10 14-12 20-7-7 0-12 3-14 8" fill="#7fd6a8"/>
  <circle cx="60" cy="74" r="44" fill="#ffb547"/>
  <ellipse cx="60" cy="92" rx="26" ry="18" fill="#ffd48a"/>
  <circle cx="45" cy="68" r="6" fill="#1e2233"/><circle cx="75" cy="68" r="6" fill="#1e2233"/>
  <circle cx="47" cy="66" r="2" fill="#fff"/><circle cx="77" cy="66" r="2" fill="#fff"/>
  <circle cx="36" cy="82" r="7" fill="#ff7a59" opacity=".45"/><circle cx="84" cy="82" r="7" fill="#ff7a59" opacity=".45"/>
  <path d="M50 84q10 9 20 0" stroke="#1e2233" stroke-width="4" fill="none" stroke-linecap="round"/>`;

// `scale` is how much of the square Pip fills. Maskable icons keep Pip inside the middle 80%.
function svg(size, scale) {
  const pipSize = size * scale;
  const x = (size - pipSize) / 2;
  const y = (size - pipSize * (128 / 120)) / 2 + size * 0.02;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" fill="#137c7a"/>
    <g transform="translate(${x} ${y}) scale(${pipSize / 120})">${pip}</g></svg>`;
}

const icons = [
  { file: "icon-192.png", size: 192, scale: 0.72 },
  { file: "icon-512.png", size: 512, scale: 0.72 },
  { file: "icon-maskable-512.png", size: 512, scale: 0.56 },
  { file: "apple-touch-icon.png", size: 180, scale: 0.68 },
];

mkdirSync("public/icons", { recursive: true });
// CHROME_PATH lets you point at a browser you already have installed.
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage();
for (const { file, size, scale } of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${svg(size, scale)}</body></html>`);
  await page.screenshot({ path: `public/icons/${file}`, omitBackground: false });
  console.log("saved", file);
}
await browser.close();
