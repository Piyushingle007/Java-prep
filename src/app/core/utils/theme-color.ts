export interface CustomHexTriad {
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
}

export interface ThemeContrastReport {
  inkOnPrimary: number;
  inkOnSecondary: number;
  accentInkOnAccent: number;
  accentOnSecondary: number;
}

export interface DerivedThemeResult {
  isDark: boolean;
  inkHex: string;
  vars: Record<string, string>;
  contrast: ThemeContrastReport;
}

export interface CuratedHexPreset {
  id: string;
  name: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
}

export const CUSTOM_THEME_VAR_NAMES = [
  '--color-paper',
  '--color-paper-2',
  '--color-paper-3',
  '--color-paper-4',
  '--color-ink',
  '--color-ink-2',
  '--color-muted',
  '--color-rule',
  '--color-accent',
  '--color-accent-hover',
  '--color-accent-ink',
  '--color-accent-soft',
  '--color-accent-soft-ink',
  '--color-focus',
  '--color-heat-0',
  '--color-heat-1',
  '--color-heat-2',
  '--color-heat-3',
  '--color-heat-4',
  '--color-code-bg',
  '--color-code-bar',
  '--color-backdrop',
] as const;

export const CURATED_60_30_10_PRESETS: readonly CuratedHexPreset[] = [
  {
    id: 'furrow-manila',
    name: 'Furrow Manila',
    primaryHex: '#f4f0e7',
    secondaryHex: '#fefdf9',
    accentHex: '#ec7728',
  },
  {
    id: 'nordic-mist',
    name: 'Nordic Mist',
    primaryHex: '#f3f7f7',
    secondaryHex: '#fcfefe',
    accentHex: '#0f6d6a',
  },
  {
    id: 'warm-editorial',
    name: 'Warm Paper',
    primaryHex: '#f5f0e6',
    secondaryHex: '#fbf8f2',
    accentHex: '#9e4720',
  },
  {
    id: 'graphite-cyan',
    name: 'Graphite Cyan',
    primaryHex: '#131920',
    secondaryHex: '#1c2430',
    accentHex: '#46c2e8',
  },
  {
    id: 'forest-amber',
    name: 'Forest Amber',
    primaryHex: '#121915',
    secondaryHex: '#1b2620',
    accentHex: '#e3a841',
  },
];

interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): Rgb {
  const norm = normalizeHex(hex) ?? '#000000';
  const n = norm.slice(1);
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const w = Math.max(0, Math.min(1, weightB));
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex(
    a.r + (b.r - a.r) * w,
    a.g + (b.g - a.g) * w,
    a.b + (b.b - a.b) * w
  );
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

function pickReadableInk(
  bgHex: string,
  darkInk: string,
  lightInk: string
): { ink: string; ratio: number } {
  const darkRatio = contrastRatio(bgHex, darkInk);
  const lightRatio = contrastRatio(bgHex, lightInk);
  return darkRatio >= lightRatio
    ? { ink: darkInk, ratio: darkRatio }
    : { ink: lightInk, ratio: lightRatio };
}

/**
 * Derives the full studio CSS token table from a 60-30-10 hex triad while preserving
 * WCAG legibility across text, surface steps, code wells, and heatmap scales.
 */
export function deriveThemeTokens(triad: CustomHexTriad): DerivedThemeResult {
  const primaryHex = normalizeHex(triad.primaryHex) ?? '#f4f0e7';
  const secondaryHex = normalizeHex(triad.secondaryHex) ?? '#fefdf9';
  const accentHex = normalizeHex(triad.accentHex) ?? '#ec7728';

  const weightedLum =
    relativeLuminance(primaryHex) * 0.67 + relativeLuminance(secondaryHex) * 0.33;
  const isDark = weightedLum < 0.28;

  // Tinted off-black / off-white ink candidates preserve hue cohesion without harsh #000/#fff.
  const darkInkCandidate = mixHex('#14171c', accentHex, 0.06);
  const lightInkCandidate = mixHex('#eff3f5', accentHex, 0.06);
  const bestSurface = isDark ? lightInkCandidate : darkInkCandidate;
  const inkChoice = pickReadableInk(secondaryHex, darkInkCandidate, lightInkCandidate);
  const inkHex =
    contrastRatio(primaryHex, inkChoice.ink) >= 4.5
      ? inkChoice.ink
      : pickReadableInk(primaryHex, '#0e1116', '#f6f8fa').ink;

  const ink2 = mixHex(inkHex, secondaryHex, 0.2);
  const muted = mixHex(inkHex, secondaryHex, 0.36);

  const paper3 = mixHex(secondaryHex, bestSurface, isDark ? 0.07 : 0.055);
  const paper4 = mixHex(secondaryHex, bestSurface, isDark ? 0.13 : 0.1);
  const ruleHex = mixHex(secondaryHex, bestSurface, isDark ? 0.22 : 0.17);

  const accentHover = mixHex(
    accentHex,
    isDark ? '#f4f7f9' : '#0f1318',
    0.14
  );
  const accentInkChoice = pickReadableInk(accentHex, '#11151b', '#f6f9fa');
  const accentSoft = mixHex(secondaryHex, accentHex, isDark ? 0.24 : 0.14);
  const accentSoftInk = pickReadableInk(accentSoft, '#11151b', '#f4f7f9').ink;

  const focusColor =
    contrastRatio(accentHex, primaryHex) >= 3 && contrastRatio(accentHex, secondaryHex) >= 3
      ? accentHex
      : accentHover;

  const heat0 = mixHex(secondaryHex, bestSurface, isDark ? 0.06 : 0.07);
  const heat1 = mixHex(heat0, accentHex, 0.28);
  const heat2 = mixHex(heat0, accentHex, 0.52);
  const heat3 = mixHex(heat0, accentHex, 0.76);
  const heat4 = accentHex;

  const codeBg = mixHex(primaryHex, secondaryHex, isDark ? 0.25 : 0.45);
  const codeBar = mixHex(secondaryHex, bestSurface, isDark ? 0.08 : 0.06);
  const { r: br, g: bg, b: bb } = hexToRgb(primaryHex);
  const backdrop = isDark
    ? `rgba(${Math.max(6, Math.round(br * 0.4))}, ${Math.max(6, Math.round(bg * 0.4))}, ${Math.max(6, Math.round(bb * 0.4))}, 0.72)`
    : 'rgba(18, 22, 28, 0.46)';

  const vars: Record<string, string> = {
    '--color-paper': primaryHex,
    '--color-paper-2': secondaryHex,
    '--color-paper-3': paper3,
    '--color-paper-4': paper4,
    '--color-ink': inkHex,
    '--color-ink-2': ink2,
    '--color-muted': muted,
    '--color-rule': ruleHex,
    '--color-accent': accentHex,
    '--color-accent-hover': accentHover,
    '--color-accent-ink': accentInkChoice.ink,
    '--color-accent-soft': accentSoft,
    '--color-accent-soft-ink': accentSoftInk,
    '--color-focus': focusColor,
    '--color-heat-0': heat0,
    '--color-heat-1': heat1,
    '--color-heat-2': heat2,
    '--color-heat-3': heat3,
    '--color-heat-4': heat4,
    '--color-code-bg': codeBg,
    '--color-code-bar': codeBar,
    '--color-backdrop': backdrop,
  };

  return {
    isDark,
    inkHex,
    vars,
    contrast: {
      inkOnPrimary: contrastRatio(primaryHex, inkHex),
      inkOnSecondary: contrastRatio(secondaryHex, inkHex),
      accentInkOnAccent: accentInkChoice.ratio,
      accentOnSecondary: contrastRatio(secondaryHex, accentHex),
    },
  };
}
