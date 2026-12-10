import { el, icon } from '../dom';
import { Avatar } from '../components/Avatar';
import { GlassButton } from '../components/GlassButton';
import { CustomColorPicker } from '../components/CustomColorPicker';
import { profileGlyph, profileIconLabels, profileIconPattern } from '../components/ProfileIconPattern';
import { themeTokens } from '../color/premiumColor';
import { parsePalette } from '../color/profileColor';
import { DEFAULT_PREMIUM_STYLE, PROFILE_ICONS, type ColorMode, type PremiumStyle } from '../state/premiumStyle';
import demoAvatar from '../assets/avatar/john-ternus-reference.png';
export const REFERENCE_PROFILE = { name: 'John Ternus', photo: demoAvatar, phone: 'online', starBadge: false };
import paletteSvg from '../assets/your-color/Icons_Container.svg';

export const premiumSwatches = parsePalette(paletteSvg);
const backIcon = '<svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10l8 8"/></svg>';
const sparkle = '<svg viewBox="0 0 18 18" width="15" height="15" fill="currentColor"><path d="M9 0c1.1 5.3 3.7 7.9 9 9-5.3 1.1-7.9 3.7-9 9C7.9 12.7 5.3 10.1 0 9 5.3 7.9 7.9 5.3 9 0Z"/></svg>';

export function colorsOf(style: PremiumStyle): string[] {
  return style.mode === 'custom' ? [style.hex] : (premiumSwatches[style.preset] ?? premiumSwatches[0]).colors;
}

export function PremiumColorsScreen({ saved, hasPremium, apply, back }: {
  saved: PremiumStyle; hasPremium: boolean; apply(style: PremiumStyle): void; back(): void;
}): HTMLElement {
  let draft = { ...saved };
  let view: ColorMode = draft.mode;
  let valid = true;
  const pattern = profileIconPattern();
  const avatar = Avatar({ src: REFERENCE_PROFILE.photo, alt: REFERENCE_PROFILE.name });
  const backButton = GlassButton({ id: 'premium-back', label: 'Back', className: 'premium-back', content: icon(backIcon, 'premium-back__icon') });
  backButton.addEventListener('click', back);
  const cover = el('header', { className: 'premium-cover' }, [pattern.element, avatar.element, backButton,
    el('div', { className: 'premium-cover__label' }, [
      el('h1', { className: 'premium-cover__name', text: REFERENCE_PROFILE.name }),
    ]),
    el('p', { className: 'premium-cover__status', text: 'online' }),
  ]);
  const presetTab = el('button', { text: 'Backgrounds', attrs: { type: 'button', id: 'premium-tab-preset', role: 'tab', 'aria-controls': 'premium-presets' } });
  const customTab = el('button', { text: 'Custom', attrs: { type: 'button', id: 'premium-tab-custom', role: 'tab', 'aria-controls': 'premium-custom' } });
  const tablist = el('div', { className: 'premium-tabs', attrs: { role: 'tablist', 'aria-label': 'Color mode' } }, [presetTab, customTab]);
  const palette = el('div', { className: 'premium-palette', attrs: { role: 'group', 'aria-label': 'Preset colors' } });
  const swatchNames = ['Blue','Green','Orange','Red','Purple','Pink','Teal','Gray'];
  const tiles = premiumSwatches.map((swatch, i) => {
    const [a, b] = swatch.colors;
    const name = `${swatchNames[i % 8]}${b ? ', gradient' : ''}`;
    const tile = el('button', { className: 'premium-preset', attrs: { type: 'button', 'aria-label': name, 'data-premium-swatch': String(i), title: name } });
    tile.style.setProperty('--swatch', b ? `linear-gradient(135deg, ${a} 50%, ${b} 50%)` : a);
    tile.addEventListener('click', () => { draft.preset = i; render(); });
    palette.append(tile);
    return tile;
  });
  const presets = el('section', { className: 'premium-presets', attrs: { role: 'tabpanel', id: 'premium-presets', 'aria-labelledby': 'premium-tab-preset' } }, [palette]);
  const picker = CustomColorPicker((hex, ok) => { if (ok) draft.hex = hex; valid = ok; render(); });
  picker.set(draft.hex);
  const locked = el('div', { className: 'premium-locked' }, [
    icon(sparkle, 'premium-locked__icon'), el('strong', { text: 'Premium required' }),
    el('p', { text: 'Preset backgrounds are still available. You can’t buy a subscription in this demo.' }),
  ]);
  const custom = el('section', { className: 'premium-custom', attrs: { role: 'tabpanel', id: 'premium-custom', 'aria-labelledby': 'premium-tab-custom', hidden: '' } }, [hasPremium ? picker.element : locked]);
  const currentGlyph = el('span', { className: 'premium-icons__current' });
  const iconOptions = el('div', { className: 'premium-icons__options', attrs: { id: 'premium-icons-panel', role: 'group', 'aria-label': 'Choose an emoji', hidden: '' } });
  const iconToggle = el('button', { className: 'premium-icons__toggle', attrs: { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'premium-icons-panel' } }, [
    el('span', { text: 'Profile Emoji' }), currentGlyph,
  ]);
  function setEmojiPicker(open: boolean): void {
    iconOptions.hidden = !open;
    iconToggle.setAttribute('aria-expanded', String(open));
    if (open) options[PROFILE_ICONS.indexOf(draft.icon)].focus();
    else iconToggle.focus();
  }
  iconToggle.addEventListener('click', () => setEmojiPicker(iconOptions.hidden === true));
  iconOptions.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    setEmojiPicker(false);
  });
  const options = PROFILE_ICONS.map((value) => {
    const button = el('button', { className: 'premium-icon-option', attrs: { type: 'button', 'data-profile-icon': value, 'aria-label': profileIconLabels[value] } }, [
      profileGlyph(value), el('span', { text: value === 'apple' ? 'Apple' : profileIconLabels[value] }),
    ]);
    iconOptions.append(button);
    button.addEventListener('click', () => {
      draft.icon = value;
      render();
      setEmojiPicker(false);
    });
    return button;
  });
  const reset = el('button', { className: 'premium-reset', text: 'Reset', attrs: { type: 'button' } });
  reset.addEventListener('click', () => {
    draft = { ...DEFAULT_PREMIUM_STYLE }; valid = true; picker.set(draft.hex); select(hasPremium ? 'custom' : 'preset');
  });
  const badge = el('span', { className: 'premium-badge' }, [icon(sparkle, 'premium-badge__star'), document.createTextNode('Premium')]);
  const actions = el('div', { className: 'premium-meta' }, [badge, reset]);
  const saveButton = el('button', { className: 'premium-save', text: 'Apply Color', attrs: { type: 'button' } });
  saveButton.addEventListener('click', () => { if (!saveButton.disabled) apply({ ...draft }); });

  const content = el('div', { className: 'premium-content' }, [tablist, presets, custom,
    el('div', { className: 'premium-icons' }, [iconToggle, iconOptions]),
    el('p', { className: 'premium-note', text: 'You can change the colors of your name and customize replies to you.' }), actions,
  ]);
  const scroll = el('div', { className: 'screen__scroll premium-scroll' }, [cover, content, el('div', { className: 'premium-footer' }, [saveButton])]);
  const element = el('main', { className: 'screen screen--premium-colors', attrs: { 'data-screen': 'premium-colors', lang: 'en' } }, [
    scroll,
  ]);
  function select(mode: ColorMode): void {
    view = mode;
    if (mode === 'preset' || hasPremium) draft.mode = mode;
    render();
  }
  presetTab.addEventListener('click', () => select('preset'));
  customTab.addEventListener('click', () => select('custom'));
  tablist.addEventListener('keydown', (event) => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    select(event.key === 'Home' ? 'preset' : event.key === 'End' ? 'custom' : view === 'custom' ? 'preset' : 'custom');
    (view === 'preset' ? presetTab : customTab).focus();
  });
  // Hiding the custom panel temporarily doesn't discard invalid draft text.
  function render(): void {
    const [a,b] = colorsOf(draft);
    for (const [k,v] of Object.entries(themeTokens(a,b))) element.style.setProperty(k,v);
    const ink = element.style.getPropertyValue('--premium-ink');
    document.documentElement.style.setProperty('--premium-editor-ink', ink);
    pattern.set(draft.icon);
    if (currentGlyph.dataset.icon !== draft.icon) {
      currentGlyph.dataset.icon = draft.icon;
      currentGlyph.replaceChildren(profileGlyph(draft.icon));
      iconToggle.setAttribute('aria-label', `Profile Emoji: ${profileIconLabels[draft.icon]}`);
    }
    options.forEach((b, i) => b.setAttribute('aria-pressed', String(PROFILE_ICONS[i] === draft.icon)));
    tiles.forEach((b,i) => b.setAttribute('aria-pressed', String(i === draft.preset)));
    presets.hidden = view !== 'preset';
    custom.hidden = view !== 'custom';
    presetTab.setAttribute('aria-selected', String(!presets.hidden));
    customTab.setAttribute('aria-selected', String(!custom.hidden));
    presetTab.tabIndex = presets.hidden ? -1 : 0;
    customTab.tabIndex = custom.hidden ? -1 : 0;
    saveButton.disabled = view === 'custom' && (!hasPremium || !valid);
  }
  render();
  return element;
}
