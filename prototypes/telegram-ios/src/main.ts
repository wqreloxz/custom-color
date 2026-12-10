import './styles/app.css';
import { DeviceFrame, resolveMode } from './components/DeviceFrame';
import { Navigator } from './navigation/Navigator';
import { SettingsScreen } from './screens/SettingsScreen';
import { EditProfileScreen } from './screens/EditProfileScreen';
import { YourColorScreen } from './screens/YourColorScreen';
import { DECORATIONS } from './decor/catalog';
import { DecorationCarousel } from './components/DecorationCarousel';
import { bindProfileTheme } from './color/profileTheme';
import { PremiumColorsScreen, colorsOf, premiumSwatches, REFERENCE_PROFILE } from './screens/PremiumColorsScreen';
import { loadStyle, persistStyle, type PremiumStyle } from './state/premiumStyle';
import { themeTokens } from './color/premiumColor';
import { profileIconPattern } from './components/ProfileIconPattern';

const app = document.getElementById('app');
if (!app) throw new Error('#app container is missing');

// Profile colour (blue by default) → Settings header, glass rims, Edit circles.
bindProfileTheme();

const params = new URLSearchParams(location.search);
const hasPremium = params.get('premium') !== '0';
const legacyColors = params.get('legacy-colors') === '1';
if (!legacyColors) document.documentElement.dataset.premiumDemo = 'true';
const settings = SettingsScreen(legacyColors ? undefined : REFERENCE_PROFILE);
let premium = loadStyle(premiumSwatches.length, hasPremium);
const savedPattern = profileIconPattern();
savedPattern.element.classList.add('premium-pattern--settings');
settings.element.querySelector('.profile-header__pattern')?.after(savedPattern.element);
const toast = document.createElement('div');
toast.className = 'premium-toast';
toast.setAttribute('role', 'status');
toast.lang = 'en';
settings.element.append(toast);
let toastTimer: ReturnType<typeof setTimeout>;
function applyPremium(style: PremiumStyle): void {
  const [a,b] = colorsOf(style);
  const root = document.documentElement;
  for (const [k,v] of Object.entries(themeTokens(a,b))) root.style.setProperty(k,v);
  root.style.setProperty('--premium-second', b ?? a);
  root.style.setProperty('--profile-header-solid', a);
  ['64%', '49%', '35%'].forEach((weight, i) => root.style.setProperty(
    `--glass-rim-${i + 1}`, `color-mix(in srgb, var(--premium-ink) ${weight}, ${a})`,
  ));
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')?.setAttribute('content', a);
  root.dataset.premiumStyled = 'true';
  savedPattern.set(style.icon);
}
if (!legacyColors) applyPremium(premium);

let lastYourColor: ReturnType<typeof YourColorScreen> | null = null;
const navigator = new Navigator(settings.element);
app.append(DeviceFrame(navigator.element, resolveMode()));
function openPremium(): void {
  navigator.push(PremiumColorsScreen({
    saved: premium, hasPremium,
    back: () => navigator.pop(),
    apply: (style) => {
      premium = style;
      const persisted = persistStyle(style);
      applyPremium(style);
      navigator.popToRoot();
      const scroll = settings.element.querySelector<HTMLElement>('.screen__scroll');
      if (scroll) scroll.scrollTop = 0;
      toast.textContent = persisted ? 'Profile color saved' : 'Color applied for this session';
      toast.classList.add('is-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
    },
  }));
}
if (!legacyColors && (params.get('screen') === 'colors' || document.body.dataset.start === 'colors')) openPremium();

// Settings → Edit → Your Color, Settings → Your Color, and back (× / ✓ on Edit, ‹ on Your Color).
// Lower screens stay mounted, so Edit Profile keeps its scroll position.
// Other taps are only logged for now.
navigator.element.addEventListener('prototype:action', (event) => {
  const detail = (event as CustomEvent<{ type: string; id?: string }>).detail;
  console.info('[prototype]', detail);
  const top = navigator.top.dataset.screen;
  // Edit Profile opens the concept; the original colour screen is kept for
  // its legacy mode and for the separate avatar-decoration carousel.
  const opensYourColor =
    (detail.id === 'your-color' && top === 'edit-profile') || (detail.id === 'change-profile-decoration' && top === 'settings');
  if (!legacyColors && detail.type === 'row' &&
      (detail.id === 'your-color' && top === 'edit-profile')) {
    openPremium();
    return;
  }
  if (detail.type === 'row' && opensYourColor) {
    lastYourColor = YourColorScreen();
    navigator.push(lastYourColor.element);
    return;
  }
  if (detail.type !== 'button') return;
  if (detail.id === 'edit-profile' && top === 'settings') {
    navigator.push(EditProfileScreen(legacyColors ? undefined : REFERENCE_PROFILE).element);
  } else if ((detail.id === 'edit-close' || detail.id === 'edit-done') && top === 'edit-profile') {
    navigator.pop();
  } else if (detail.id === 'color-back' && top === 'your-color') {
    navigator.pop();
  } else if (detail.id === 'apply-style' && top === 'your-color') {
    // Saved by the screen (Apply Style) → straight back to Settings, which
    // already shows the new decoration.
    navigator.popToRoot();
  }
});

// Handy for manual checks in the browser console.
Object.assign(window, { prototype: { settings, navigator, decorations: DECORATIONS, DecorationCarousel, yourColor: () => lastYourColor } });
