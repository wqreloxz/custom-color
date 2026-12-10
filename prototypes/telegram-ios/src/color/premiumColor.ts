export type HSV = { h: number; s: number; v: number };
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function normalHex(value: string): string | null {
  const match = /^#?([\da-f]{6}|[\da-f]{3})$/i.exec(value.trim());
  if (!match) return null;
  const raw = match[1];
  return `#${(raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw).toUpperCase()}`;
}

export function hsvToHex({ h, s, v }: HSV): string {
  const pos = ((h % 360) + 360) % 360 / 60;
  const chroma = clamp(v) * clamp(s);
  const x = chroma * (1 - Math.abs(pos % 2 - 1));
  const rgb = [[chroma,x,0],[x,chroma,0],[0,chroma,x],[0,x,chroma],[x,0,chroma],[chroma,0,x]][Math.floor(pos)];
  return '#' + rgb.map(c => Math.round((c + clamp(v) - chroma) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function hexToHsv(hex: string, previous: HSV = { h: 0, s: 0, v: 0 }): HSV {
  const rgb = normalHex(hex);
  if (!rgb) return previous;
  const [r, g, b] = [1,3,5].map(i => parseInt(rgb.slice(i, i + 2), 16) / 255);
  const v = Math.max(r,g,b);
  const d = v - Math.min(r,g,b);
  const sector = !d ? previous.h / 60 : v === r ? (g-b)/d : v === g ? (b-r)/d + 2 : (r-g)/d + 4;
  return { h: ((sector * 60) % 360 + 360) % 360, s: v ? d / v : previous.s, v };
}

function luminance(hex: string): number {
  const [r,g,b] = [1,3,5].map(i => {
    const c = parseInt(hex.slice(i,i+2),16) / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

export function themeTokens(a: string, b = a): Record<string,string> {
  // Use one ink colour throughout, including two-tone presets. A subtle veil
  // keeps mixed dark/light gradients readable without losing their accent.
  const darkInk = (luminance(a) + luminance(b)) / 2 > .34;
  const veil = darkInk ? '#FFFFFF' : '#080E22';
  const edgeA = `color-mix(in srgb, ${a} 73%, ${veil})`;
  const edgeB = `color-mix(in srgb, ${b} 61%, ${veil})`;
  return {
    '--premium-base': a,
    '--premium-cover': a === '#000000' && b === a ? 'radial-gradient(ellipse at 50% 70%, #303030 0%, #171717 59%, #070707 100%)' : `radial-gradient(ellipse at 50% 46%, #ffffff2e, transparent 66%), linear-gradient(152deg, ${edgeA}, ${edgeB})`,
    '--premium-ink': darkInk ? '#161525' : '#FFFFFF',
    '--premium-secondary': darkInk ? '#242338' : '#FFFFFF',
    '--premium-tint': darkInk ? '#17172d' : '#FFFFFF',
  };
}
