import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// RAI-64 / RAI-65: the language picker's error color and text size (docs/stories/OPS-15/ux-plan-language-picker.md).
const css = readFileSync(new URL('../../apps/frontend/styles/panel.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, body]) => ({
  selectors: selectors.split(',').map((selector) => selector.trim()),
  body,
}));
const bodiesOf = (selector) => rules.filter((rule) => rule.selectors.includes(selector)).map((rule) => rule.body);
const channels = (hex) => hex.match(/[0-9a-f]{2}/gi).map((value) => Number.parseInt(value, 16));
const luminance = (rgb) => rgb
  .map((value) => value / 255)
  .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
const contrast = (a, b) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

describe('panel language picker styles', () => {
  it('declares --danger in :root', () => {
    expect(bodiesOf(':root').join(';')).toMatch(/--danger:\s*#ff9a9a\s*;/);
  });

  it('keeps the error text at 4.5:1 or more over the topbar composited on white', () => {
    const danger = channels(bodiesOf(':root').join(';').match(/--danger:\s*#([0-9a-f]{6})/i)[1]);
    const [, r, g, b, alpha] = bodiesOf('.topbar').join(';').match(/background:\s*rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)/);
    const background = [r, g, b].map((value) => Number(value) * (alpha / 100) + 255 * (1 - alpha / 100));
    expect(contrast(danger, background)).toBeGreaterThanOrEqual(4.5);
  });

  it('renders the label and the select at 12px, never below', () => {
    for (const selector of ['.language-picker', '.language-picker select']) {
      const sizes = bodiesOf(selector).flatMap((body) => [...body.matchAll(/font-size:\s*([\d.]+)px/g)].map((match) => Number(match[1])));
      expect(sizes, selector).toEqual([12]);
    }
  });

  it('dims the select that is aria-disabled while saving', () => {
    expect(bodiesOf('.language-picker select[aria-disabled="true"]').join(';')).toMatch(/opacity:\s*\.7/);
  });

  // Browser measurement (2026-12-23): "Português (Brasil)" at 12px needs 151px; the margin covers other system fonts.
  it('lets the select show the longest language name in full', () => {
    const caps = bodiesOf('.language-picker select').flatMap((body) => [...body.matchAll(/max-width:\s*([\d.]+)px/g)].map((match) => Number(match[1])));
    expect(caps).toEqual([170]);
  });

  it('fits a four-line notice inside the 54px mobile topbar', () => {
    const height = Number(bodiesOf('.topbar').join(';').match(/height:\s*(54)px/)[1]);
    const lineHeight = Number(bodiesOf('.language-picker .locale-notice').join(';').match(/line-height:\s*([\d.]+)\s*(?:;|$)/)?.[1]);
    expect(4 * 12 * lineHeight).toBeLessThanOrEqual(height);
  });
});
