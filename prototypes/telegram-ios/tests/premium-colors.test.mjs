import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const INDEX = new URL('../dist/index.html', import.meta.url);
const STANDALONE = new URL('../dist/custom-premium-colors.html', import.meta.url);
const KEY = 'gram:premium-profile-style:v1';
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function run(fn, { url = INDEX, query = '?mode=frame&screen=colors', mobile = false } = {}) {
  const page = await browser.newPage({ viewport: mobile ? { width: 320, height: 640 } : { width: 560, height: 960 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(`${url.href}${query}`);
    await fn(page);
    assert.deepEqual(errors, []);
  } finally { await page.context().close(); }
}
const tab = (page, name) => page.getByRole('tab', { name });
const field = page => page.getByRole('textbox', { name: 'HEX color' });
const apply = page => page.getByRole('button', { name: 'Apply Color' });
const draft = page => page.locator('.screen--premium-colors').evaluate(n => n.style.getPropertyValue('--premium-base'));
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);

test('standalone opens offline with presets (16) and intact avatar; edit route still opens the editor', () => run(async page => {
  assert.equal(await page.locator('[data-premium-swatch]').count(), 16);
  assert.equal(await page.locator('.premium-cover img').evaluate(img => img.complete && img.naturalWidth > 0), true);
  await page.getByRole('button', { name: 'Back' }).click();
  await page.locator('[data-action="edit-profile"]').click();
  await page.locator('[data-row="your-color"]').click();
  assert.equal(await page.locator('html').getAttribute('data-active-screen'), 'premium-colors');
}, { url: STANDALONE, query: '?mode=frame' }));

test('HEX validates and normalizes; preview does not save until applied, then cover and icon survive reload', () => run(async page => {
  await tab(page, 'Custom').click();
  await field(page).fill('zzzz');
  assert.equal(await field(page).getAttribute('aria-invalid'), 'true');
  assert.equal(await apply(page).isDisabled(), true);
  await field(page).fill('#a4f');
  await field(page).press('Enter');
  assert.equal(await field(page).inputValue(), '#AA44FF');
  assert.equal(await draft(page), '#AA44FF');
  assert.equal(await saved(page), null);
  assert.equal(await page.locator('html').evaluate(n => n.style.getPropertyValue('--premium-base')), '#000000');
  await page.locator('.premium-icons__toggle').click();
  await page.locator('[data-profile-icon="heart"]').click();
  await apply(page).click();
  assert.equal(await page.locator('html').getAttribute('data-active-screen'), 'settings');
  assert.deepEqual(await saved(page), { mode: 'custom', preset: 0, hex: '#AA44FF', icon: 'heart' });
  const bg = await page.locator('.profile-header__color').evaluate(n => getComputedStyle(n).backgroundImage);
  assert.match(bg, /color\(srgb |rgb\(/);
  assert.equal(await page.locator('.premium-pattern--settings svg').count(), 1);
  await page.reload();
  assert.equal(await field(page).inputValue(), '#AA44FF');
  assert.equal(await page.locator('.premium-icons__current').getAttribute('data-icon'), 'heart');
  assert.equal(await page.locator('.profile-header__color').evaluate(n => getComputedStyle(n).backgroundImage), bg);
}));

test('pointer drag + keyboard spectrum + brightness control all update preview and HEX; reset restores default', () => run(async page => {
  await tab(page, 'Custom').press('ArrowRight');
  await tab(page, 'Backgrounds').press('ArrowRight');
  assert.equal(await tab(page, 'Custom').getAttribute('aria-selected'), 'true');
  const plane = page.locator('.custom-picker__plane');
  const r = await plane.boundingBox();
  const start = await field(page).inputValue();
  await page.mouse.move(r.x + 5, r.y + 5);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * .37, r.y + r.height * .25, { steps: 4 });
  await page.mouse.up();
  const moved = await field(page).inputValue();
  assert.notEqual(moved, start);
  await plane.press('ArrowRight');
  assert.notEqual(await field(page).inputValue(), moved);
  await page.getByRole('slider', { name: 'Brightness' }).press('End');
  assert.equal(await field(page).inputValue(), '#000000');
  assert.equal(await draft(page), '#000000');
  await page.getByRole('button', { name: 'Reset' }).click();
  assert.equal(await tab(page, 'Custom').getAttribute('aria-selected'), 'true');
  assert.equal(await page.locator('[data-premium-swatch="0"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await field(page).inputValue(), '#000000');
}));

test('tap controls fit narrow mobile viewport; backing out cancels the draft', () => run(async page => {
  await tab(page, 'Custom').tap();
  await page.locator('.custom-picker__plane').tap({ position: { x: 30, y: 30 } });
  assert.notEqual(await field(page).inputValue(), '#000000');
  assert.equal(await page.locator('.premium-scroll').evaluate(n => n.scrollWidth <= n.clientWidth), true);
  await page.getByRole('button', { name: 'Back' }).tap();
  assert.equal(await saved(page), null);
}, { query: '?mode=device&screen=colors', mobile: true }));

test('without demo Premium the custom tab is locked but a two-tone preset can be applied', () => run(async page => {
  await tab(page, 'Custom').click();
  assert.equal(await field(page).count(), 0);
  assert.equal(await apply(page).isDisabled(), true);
  assert.equal(await page.getByText('Premium required', { exact: true }).isVisible(), true);
  await tab(page, 'Backgrounds').click();
  await page.locator('[data-premium-swatch="12"]').click();
  await apply(page).click();
  assert.equal((await saved(page)).preset, 12);
  assert.equal((await saved(page)).mode, 'preset');
}, { query: '?mode=frame&screen=colors&premium=0' }));


test('pill opens emoji choices by keyboard; Escape cancels and a choice closes it', () => run(async page => {
  const row = page.getByRole('button', { name: /^Profile Emoji:/ });
  const panel = page.getByRole('group', { name: 'Choose an emoji' });
  assert.equal(await page.getByText('Add icons to Profile', { exact: true }).count(), 0);
  assert.equal(await row.getAttribute('aria-label'), 'Profile Emoji: Apple logo');
  assert.equal(await row.locator('.premium-icons__current svg').count(), 1);
  assert.equal(await row.getAttribute('aria-expanded'), 'false');
  await row.press('Enter');
  assert.equal(await panel.getByRole('button').count(), 12);
  assert.equal(await panel.getByRole('button', { name: 'Apple logo' }).evaluate(n => n === document.activeElement), true);
  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(), false);
  assert.equal(await row.evaluate(n => n === document.activeElement), true);
  await row.click();
  await panel.getByRole('button', { name: 'Butterfly' }).click();
  assert.equal(await row.getAttribute('aria-label'), 'Profile Emoji: Butterfly');
  assert.equal(await row.locator('.premium-icons__current').textContent(), '🦋');
  assert.equal(await row.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('.premium-cover .premium-pattern text').count(), 12);
  assert.equal(await saved(page), null);
  await row.click();
  await panel.getByRole('button', { name: 'None', exact: true }).click();
  assert.equal(await page.locator('.premium-cover .premium-pattern svg').count(), 0);
  await apply(page).click();
  assert.equal((await saved(page)).icon, 'none');
}));
