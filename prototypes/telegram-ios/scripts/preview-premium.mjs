import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const output = resolve(process.argv[2] ?? '.screenshots');
mkdirSync(output, { recursive: true });
const url = new URL('../dist/index.html?mode=frame&screen=colors', import.meta.url).href;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 650, height: 980 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
try {
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  const save = async (name, visibleHeight) => {
    await page.evaluate(async () => { await Promise.all([...document.images].map(img => img.decode().catch(() => undefined))); });
    const box = await page.locator('.device').boundingBox();
    await page.screenshot({ path: resolve(output, `${name}.png`), animations: 'disabled',
      clip: { x: box.x - 83, y: box.y - 17, width: box.width + 166, height: visibleHeight ?? box.height + 35 } });
  };
  await save('01-reference-black', 594);
  await page.locator('.premium-icons__toggle').click();
  await page.locator('[data-profile-icon="star"]').click();
  await page.getByRole('textbox', {name:'HEX color'}).fill('#5058D6');
  await page.getByRole('textbox', {name:'HEX color'}).evaluate(n => n.blur());
  await save('02-custom-color', 795);
  await page.getByRole('tab', {name:'Backgrounds'}).click();
  await page.locator('[data-premium-swatch="12"]').click();
  await save('03-backgrounds', 640);
} finally { await browser.close(); }
