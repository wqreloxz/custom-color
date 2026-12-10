import { el, icon } from '../dom';
import type { ProfileIcon } from '../state/premiumStyle';

const apple = '<path d="M16.54 1.4c.12 1.07-.38 2.19-1.05 2.97-.71.81-1.85 1.43-2.95 1.34-.14-1.06.4-2.18 1.03-2.87.74-.8 1.98-1.39 2.97-1.44Zm3.47 16.53c-.47 1.1-.7 1.59-1.31 2.57-.87 1.39-2.1 3.11-3.63 3.13-1.36.02-1.71-.89-3.57-.88-1.86.01-2.25.9-3.61.88-1.53-.02-2.7-1.58-3.58-2.97-2.45-3.91-2.72-8.5-1.21-10.95C4.17 7.98 5.84 7 7.41 7c1.6 0 2.61.89 3.93.89 1.28 0 2.06-.89 3.92-.89 1.4 0 2.9.8 3.97 2.19-3.49 1.91-2.92 6.89.78 8.74Z"/>';
const emoji: Record<Exclude<ProfileIcon, 'none' | 'apple'>, string> = {
  leaf: '🍃', star: '⭐', heart: '❤️', bolt: '⚡', sparkles: '✨', fire: '🔥',
  moon: '🌙', butterfly: '🦋', flower: '🌸', cat: '🐱',
};
export const profileIconLabels: Record<ProfileIcon, string> = {
  none: 'None', apple: 'Apple logo', leaf: 'Leaf', star: 'Star', heart: 'Heart', bolt: 'Lightning',
  sparkles: 'Sparkles', fire: 'Fire', moon: 'Moon', butterfly: 'Butterfly', flower: 'Flower', cat: 'Cat',
};

export function profileGlyph(value: ProfileIcon): HTMLElement {
  if (value !== 'none' && value !== 'apple') {
    return el('span', { className: 'premium-glyph premium-emoji', text: emoji[value], attrs: { 'aria-hidden': 'true' } });
  }
  return icon(`<svg viewBox="0 0 24 24" fill="currentColor">${value === 'apple' ? apple
    : '<path d="M5 11h14v2H5z"/>'}</svg>`, 'premium-glyph');
}

export function profileIconPattern(): { element: HTMLElement; set(value: ProfileIcon): void } {
  const element = el('div', { className: 'premium-pattern', attrs: { 'aria-hidden': 'true' } });
  const marks = [
    [106,48,13,-12,.65],[295,48,13,-9,.65],[137,67,13,-13,.8],[262,67,13,10,.8],
    [84,83,16,-14,.85],[316,83,16,10,.85], [124,105,19,-9,1],[276,105,19,10,1],
    [99,141,14,-13,.82],[301,141,14,9,.82],[141,159,17,-12,.88],[259,159,17,8,.88],
  ];
  let current: ProfileIcon | undefined;
  return { element, set(value) {
    if (value === current) return;
    current = value;
    const mark = value === 'none' ? '' : value === 'apple' ? apple
      : `<text x="12" y="18" text-anchor="middle" class="premium-emoji" font-size="19">${emoji[value]}</text>`;
    element.innerHTML = value === 'none' ? '' : `<svg viewBox="0 0 400 224" fill="currentColor">${marks.map(([x,y,size,angle,alpha]) =>
      `<g opacity="${alpha}" transform="translate(${x} ${y}) rotate(${angle}) scale(${size/24}) translate(-12 -12)">${mark}</g>`).join('')}</svg>`;
  } };
}
