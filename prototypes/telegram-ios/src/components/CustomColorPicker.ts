import { el } from '../dom';
import { hexToHsv, hsvToHex, normalHex, type HSV } from '../color/premiumColor';

export function CustomColorPicker(onChange: (hex: string, valid: boolean) => void) {
  let hsv: HSV = { h: 0, s: 0, v: 1 };
  const chip = el('span', { className: 'custom-picker__chip', attrs: { 'aria-hidden': 'true' } });
  const text = el('input', { className: 'custom-picker__hex', attrs: {
    type: 'text', 'aria-label': 'HEX color', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '7',
    'aria-describedby': 'premium-hex-error', placeholder: '#000000',
  } });
  const error = el('span', { className: 'custom-picker__error', text: 'Use #RGB or #RRGGBB', attrs: { id: 'premium-hex-error', role: 'status', hidden: '' } });
  const pick = el('div', { className: 'custom-picker__plane', attrs: {
    tabindex: '0', role: 'group', 'aria-label': 'Color spectrum. Left and right change hue; up and down change saturation.',
  } }, [el('span', { className: 'custom-picker__cursor', attrs: { 'aria-hidden': 'true' } })]);
  const shade = el('input', { className: 'custom-picker__shade', attrs: {
    type: 'range', min: '0', max: '100', step: '1', 'aria-label': 'Brightness',
  } });
  const element = el('section', { className: 'custom-picker', attrs: { 'aria-label': 'Color picker' } }, [
    el('div', { className: 'custom-picker__top' }, [chip, text, error]), pick,
    el('div', { className: 'custom-picker__range' }, [shade]),
  ]);

  function draw(updateText = true): string {
    const hex = hsvToHex(hsv);
    if (updateText) text.value = hex;
    text.removeAttribute('aria-invalid');
    error.hidden = true;
    element.style.setProperty('--pick-color', hex);
    element.style.setProperty('--pick-full', hsvToHex({ ...hsv, v: 1 }));
    element.style.setProperty('--pick-x', `${hsv.h / 360 * 100}%`);
    element.style.setProperty('--pick-y', `${(1 - hsv.s) * 100}%`);
    element.dataset.black = String(hsv.v === 0);
    shade.value = String(Math.round((1 - hsv.v) * 100));
    shade.setAttribute('aria-valuetext', `${Math.round(hsv.v * 100)}%`);
    return hex;
  }

  const commit = () => onChange(draw(), true);
  text.addEventListener('input', () => {
    const next = normalHex(text.value);
    if (!next) {
      text.setAttribute('aria-invalid', 'true');
      error.hidden = false;
      onChange(hsvToHex(hsv), false);
      return;
    }
    hsv = hexToHsv(next, hsv);
    onChange(draw(false), true);
  });
  text.addEventListener('blur', () => { if (normalHex(text.value)) draw(); });
  text.addEventListener('keydown', (event) => { if (event.key === 'Enter' && normalHex(text.value)) draw(); });
  shade.addEventListener('input', () => {
    hsv.v = 1 - Number(shade.value) / 100;
    commit();
  });

  function sample(event: PointerEvent): void {
    const r = pick.getBoundingClientRect();
    const unit = (n: number) => Math.max(0, Math.min(1, n));
    hsv.h = Math.min(359.99, unit((event.clientX - r.left) / r.width) * 360);
    hsv.s = 1 - unit((event.clientY - r.top) / r.height);
    // Picking a hue from pure black should immediately show the chosen colour.
    if (hsv.v === 0) hsv.v = 1;
    commit();
  }
  pick.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    pick.setPointerCapture(event.pointerId);
    sample(event);
  });
  pick.addEventListener('pointermove', (event) => { if (pick.hasPointerCapture(event.pointerId)) sample(event); });
  pick.addEventListener('keydown', (event) => {
    const dx = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const dy = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    hsv.h = (hsv.h + 360 + dx * (event.shiftKey ? 30 : 3)) % 360;
    hsv.s = Math.max(0, Math.min(1, hsv.s + dy * (event.shiftKey ? .2 : .02)));
    if (hsv.v === 0) hsv.v = 1;
    commit();
  });

  return { element, set(hex: string) { hsv = hexToHsv(hex); draw(); } };
}
