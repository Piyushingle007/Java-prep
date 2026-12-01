import { describe, it, expect } from 'vitest';
import {
  CURATED_60_30_10_PRESETS,
  contrastRatio,
  deriveThemeTokens,
  normalizeHex,
} from './theme-color';

describe('theme-color 60-30-10 engine', () => {
  it('normalizes 3-digit and 6-digit hex inputs and rejects malformed strings', () => {
    expect(normalizeHex('#abc')).toBe('#aabbcc');
    expect(normalizeHex('1F6F6D')).toBe('#1f6f6d');
    expect(normalizeHex('  #38BDF8 ')).toBe('#38bdf8');
    expect(normalizeHex('#12345')).toBeNull();
    expect(normalizeHex('not-a-color')).toBeNull();
  });

  it('derives light-mode 60-30-10 tokens with WCAG AA+ ink and button contrast', () => {
    const derived = deriveThemeTokens({
      primaryHex: '#f5f0e6',
      secondaryHex: '#fbf8f2',
      accentHex: '#9e4720',
    });

    expect(derived.isDark).toBe(false);
    expect(derived.vars['--color-paper']).toBe('#f5f0e6');
    expect(derived.vars['--color-paper-2']).toBe('#fbf8f2');
    expect(derived.vars['--color-accent']).toBe('#9e4720');
    expect(derived.contrast.inkOnPrimary).toBeGreaterThanOrEqual(4.5);
    expect(derived.contrast.inkOnSecondary).toBeGreaterThanOrEqual(4.5);
    expect(derived.contrast.accentInkOnAccent).toBeGreaterThanOrEqual(4.5);
  });

  it('derives dark-mode 60-30-10 tokens with distinct 5-step heatmap colors', () => {
    const derived = deriveThemeTokens({
      primaryHex: '#131920',
      secondaryHex: '#1c2430',
      accentHex: '#46c2e8',
    });

    expect(derived.isDark).toBe(true);
    expect(derived.contrast.inkOnPrimary).toBeGreaterThanOrEqual(7);
    expect(derived.contrast.accentInkOnAccent).toBeGreaterThanOrEqual(4.5);

    const heatStops = [
      derived.vars['--color-heat-0'],
      derived.vars['--color-heat-1'],
      derived.vars['--color-heat-2'],
      derived.vars['--color-heat-3'],
      derived.vars['--color-heat-4'],
    ];
    expect(new Set(heatStops).size).toBe(5);
    expect(contrastRatio('#131920', derived.vars['--color-ink'])).toBeGreaterThanOrEqual(7);
  });

  it('provides accessible curated 60-30-10 starter presets', () => {
    for (const preset of CURATED_60_30_10_PRESETS) {
      const derived = deriveThemeTokens(preset);
      expect(derived.contrast.inkOnPrimary).toBeGreaterThanOrEqual(4.5);
      expect(derived.contrast.accentInkOnAccent).toBeGreaterThanOrEqual(4.5);
    }
  });
});
