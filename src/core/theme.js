/* Ink & Paper Zine — semantic design tokens, Light ("Day Paper") and Dark ("Ink Night") themes,
   type scale, spacing scale and WCAG contrast utilities.
   Pure module (zero DOM requirement in Node): setTheme() only touches document when available. */

export const FONT_UI = '"Space Grotesk", "Segoe UI", sans-serif';
export const FONT_DISPLAY = '"Bangers", "Arial Black", Impact, sans-serif';

/* Fixed logical type scale on 360px logical canvas (~1.083x CSS px on a 390px phone).
   5-size discipline with clear jumps, plus Bangers display steps. */
export const TYPE = Object.freeze({
  eyebrow: 10,     // uppercase tracked section labels
  label: 11,       // tab labels, badges, compact metadata
  body: 12.5,      // list descriptions, secondary copy
  button: 13,      // compact button text (Space Grotesk 700)
  title: 15,       // card/item titles (Space Grotesk 700)
  heading: 26,     // screen title (Bangers)
  hero: 40         // victory / evolution display (Bangers)
});

export const SPACE = Object.freeze({
  xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32
});

export const MOTION = Object.freeze({
  pressMs: 110,    // instant tactile feedback (<80ms perceptual threshold after frame)
  stateMs: 240,    // state changes (ease-out quart)
  modalMs: 320     // modal entrances (ease-out quart)
});

/* Two-layer color architecture:
   - Semantic pairs follow an explicit on-color contract:
     onBrand->brand, onVermilion->vermilion, onGold->gold, onGreen->green, onGem->gem (always >= 4.5:1).
     *Ink text colors go on paper/surface/surfaceAlt or matching *Tint surfaces (always >= 4.5:1).
     *Soft colors are for non-text icons/large accents (>= 3:1 on paper & surface). */
export const PALETTES = Object.freeze({
  light: Object.freeze({
    name: 'light',
    label: 'Day Paper',
    paper: '#F4EFE4',
    surface: '#FCFAF4',
    surfaceAlt: '#ECE5D6',
    surfaceRaised: '#FCFAF4',
    ink: '#20242B',
    inkSoft: '#464B54',
    inkMuted: '#5B574E',
    border: '#20242B',
    line: '#CFC5B0',
    lineStrong: '#20242B',
    grid: '#E7DFCF',
    gridMajor: '#D9CEB8',
    shadow: '#20242B',
    scrim: 'rgba(24, 22, 18, 0.52)',

    brand: '#1D48C9',
    brandDark: '#15379E',
    onBrand: '#FCFAF4',
    brandInk: '#1B43B8',
    brandTint: '#E3EAFC',
    brandSoft: '#1D48C9',

    vermilion: '#C53322',
    vermilionDark: '#9C2518',
    onVermilion: '#FCFAF4',
    vermilionInk: '#A92215',
    vermilionTint: '#FBE7E1',
    vermilionSoft: '#BE3526',

    gold: '#F5C42B',
    goldDark: '#D4A21B',
    onGold: '#20242B',
    goldTint: '#FBF0CC',
    goldInk: '#7A5000',

    green: '#1E7340',
    onGreen: '#FCFAF4',
    greenInk: '#186333',
    greenTint: '#E1F2E4',

    gem: '#6C2BC9',
    onGem: '#FCFAF4',
    gemInk: '#5B21B6',
    gemTint: '#F1E7FC',

    unitBlue: '#1D48C9',
    hpTrack: '#E3DAC8',
    sceneryFar: '#B4BCC9',
    sceneryMid: '#9FA9B8',
    sceneryLight: '#CBD2DD',
    cloud: '#C4CCD8'
  }),

  dark: Object.freeze({
    name: 'dark',
    label: 'Ink Night',
    paper: '#1B1E24',
    surface: '#262A33',
    surfaceAlt: '#14161B',
    surfaceRaised: '#2D323D',
    ink: '#F2EFE6',
    inkSoft: '#C8C4B9',
    inkMuted: '#A6A195',
    border: '#0E1014',
    line: '#3B414D',
    lineStrong: '#555D6B',
    grid: '#232730',
    gridMajor: '#2C323D',
    shadow: '#0E1014',
    scrim: 'rgba(8, 9, 12, 0.62)',

    brand: '#2B59D9',
    brandDark: '#1E43AD',
    onBrand: '#FCFAF4',
    brandInk: '#C2D2FF',
    brandTint: '#233154',
    brandSoft: '#7BA2FF',

    vermilion: '#C53322',
    vermilionDark: '#A8281A',
    onVermilion: '#FCFAF4',
    vermilionInk: '#FFB4A8',
    vermilionTint: '#3E2422',
    vermilionSoft: '#FF7E6C',

    gold: '#F5C42B',
    goldDark: '#D4A21B',
    onGold: '#20242B',
    goldTint: '#3B311A',
    goldInk: '#F8D56B',

    green: '#237D49',
    onGreen: '#FCFAF4',
    greenInk: '#8CE8AC',
    greenTint: '#1D3A27',

    gem: '#7D3FE0',
    onGem: '#FCFAF4',
    gemInk: '#DCC0FF',
    gemTint: '#322445',

    unitBlue: '#5B8CFF',
    hpTrack: '#101216',
    sceneryFar: '#39414F',
    sceneryMid: '#4B5566',
    sceneryLight: '#303742',
    cloud: '#3B4452'
  })
});

/* T = semantic tokens; COLORS = legacy-compatible mirror on the SAME live object so every
   existing `import { COLORS as C }` module automatically follows theme switches. */
function legacyAliases(p) {
  return {
    teal: p.brand,
    tealDark: p.brandDark,
    tealDeep: p.name === 'dark' ? '#14245C' : '#122C7E',
    tealLight: p.brandSoft,
    blue: p.unitBlue,
    blueDark: p.brandDark,
    blueSoft: p.brandSoft,
    purple: p.gem,
    purpleDark: p.name === 'dark' ? '#DCC0FF' : '#4E1D99',
    gold: p.gold,
    goldDark: p.goldInk,
    red: p.name === 'dark' ? '#FF7E6C' : '#C53322',
    green: p.green,
    ink: p.ink,
    pencil: p.name === 'dark' ? '#68707D' : '#9A927F',
    pencilDark: p.inkMuted,
    paper: p.paper,
    grid: p.grid,
    panel: p.surface,
    grey: p.inkMuted,
    equipBlue: p.brand
  };
}

export const T = Object.assign({}, PALETTES.light, legacyAliases(PALETTES.light));
export const COLORS = T;

let activeMode = 'light';

export function getThemeMode() {
  return activeMode;
}

export function isDarkMode() {
  return activeMode === 'dark';
}

export function setTheme(mode) {
  const next = mode === 'dark' ? 'dark' : 'light';
  activeMode = next;
  const p = PALETTES[next];
  const merged = Object.assign({}, p, legacyAliases(p));
  for (const k of Object.keys(T)) delete T[k];
  for (const k of Object.keys(merged)) T[k] = merged[k];

  if (typeof document !== 'undefined') {
    try {
      if (document.documentElement) document.documentElement.setAttribute('data-theme', next);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'dark' ? '#1B1E24' : '#F4EFE4');
    } catch (e) { /* non-browser environment */ }
  }
  return T;
}

/* Brighten dark-era hex colors for chalk-on-charcoal legibility in Ink Night mode. */
export function surfaceColor(hex) {
  if (!isDarkMode()) return hex;
  const h = String(hex).replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const t = 0.3;
  const rr = Math.round(r + (242 - r) * t), gg = Math.round(g + (239 - g) * t), bb = Math.round(b + (230 - b) * t);
  return '#' + [rr, gg, bb].map(v => v.toString(16).padStart(2, '0')).join('');
}

function channelLin(v) {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex) {
  const s = String(hex).trim();
  if (s.startsWith('rgb')) {
    const m = s.match(/[\d.]+/g);
    if (!m || m.length < 3) return 0;
    return 0.2126 * channelLin(+m[0]) + 0.7152 * channelLin(+m[1]) + 0.0722 * channelLin(+m[2]);
  }
  const h = s.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const r = parseInt(full.slice(0, 2), 16), g = parseInt(full.slice(2, 4), 16), b = parseInt(full.slice(4, 6), 16);
  return 0.2126 * channelLin(r) + 0.7152 * channelLin(g) + 0.0722 * channelLin(b);
}

export function contrastRatio(a, b) {
  const la = relativeLuminance(a), lb = relativeLuminance(b);
  const hi = Math.max(la, lb), lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}
