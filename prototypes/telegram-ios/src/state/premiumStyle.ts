import { normalHex } from '../color/premiumColor';

export const PROFILE_ICONS = ['none', 'apple', 'leaf', 'star', 'heart', 'bolt', 'sparkles', 'fire', 'moon', 'butterfly', 'flower', 'cat'] as const;
export type ProfileIcon = typeof PROFILE_ICONS[number];
export type ColorMode = 'preset' | 'custom';
export type PremiumStyle = { mode: ColorMode; preset: number; hex: string; icon: ProfileIcon };
export const PREMIUM_STYLE_KEY = 'gram:premium-profile-style:v1';
export const DEFAULT_PREMIUM_STYLE: Readonly<PremiumStyle> = { mode: 'custom', preset: 0, hex: '#000000', icon: 'apple' };

export function loadStyle(presetCount: number, hasPremium: boolean): PremiumStyle {
  try {
    const item = JSON.parse(localStorage.getItem(PREMIUM_STYLE_KEY) ?? 'null') as Partial<PremiumStyle> | null;
    if (!item) return { ...DEFAULT_PREMIUM_STYLE, mode: hasPremium ? DEFAULT_PREMIUM_STYLE.mode : 'preset' };
    const hex = typeof item.hex === 'string' ? normalHex(item.hex) : null;
    return {
      mode: item.mode === 'custom' && hex && hasPremium ? 'custom' : 'preset',
      preset: typeof item.preset === 'number' && Number.isInteger(item.preset) && item.preset >= 0 && item.preset < presetCount ? item.preset : 0,
      hex: hex ?? DEFAULT_PREMIUM_STYLE.hex,
      icon: item.icon && PROFILE_ICONS.includes(item.icon) ? item.icon : DEFAULT_PREMIUM_STYLE.icon,
    };
  } catch {
    return { ...DEFAULT_PREMIUM_STYLE, mode: hasPremium ? DEFAULT_PREMIUM_STYLE.mode : 'preset' };
  }
}

export function persistStyle(style: PremiumStyle): boolean {
  try {
    localStorage.setItem(PREMIUM_STYLE_KEY, JSON.stringify(style));
    return true;
  } catch {
    return false;
  }
}
