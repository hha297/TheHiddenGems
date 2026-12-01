import { describe, expect, it } from 'vitest';
import { colors, spacing, radii, theme, typography } from './index.js';

describe('design-tokens', () => {
  it('exposes the primary brand palette from DESIGN.MD', () => {
    expect(colors.primary).toBe('#174C3C');
    expect(colors.primaryHover).toBe('#123D30');
    expect(colors.primarySoft).toBe('#E2ECE6');
    expect(colors.accent).toBe('#A8D96C');
    expect(colors.canvas).toBe('#F3F2EA');
    expect(colors.surface).toBe('#FFFFFF');
    expect(colors.ink).toBe('#242820');
  });

  it('uses a 4px spacing base', () => {
    expect(spacing.xs).toBe(4);
    expect(spacing.sm).toBe(8);
    expect(spacing.lg).toBe(16);
  });

  it('defines the documented radius scale', () => {
    expect(radii.xs).toBe(4);
    expect(radii.sm).toBe(8);
    expect(radii.md).toBe(12);
    expect(radii.lg).toBe(16);
    expect(radii.xl).toBe(20);
    expect(radii.full).toBe(9999);
  });

  it('provides a light theme with semantic roles', () => {
    expect(theme.mode).toBe('light');
    expect(theme.color.primary).toBe(colors.primary);
    expect(theme.color.background).toBe(colors.canvas);
    expect(typography.bodyMd.fontSize).toBe(21);
  });
});
