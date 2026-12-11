import { describe, expect, it } from 'vitest';
import { logoTypeStyle, theme, typeStyle } from './theme';

describe('mobile theme adapter', () => {
  it('exposes shared semantic colors', () => {
    expect(theme.color.primary).toBe('#174C3C');
    expect(theme.color.background).toBeTruthy();
    expect(theme.spacing.md).toBe(12);
    expect(theme.interaction.touchTargetMin).toBe(44);
  });

  it('maps type scales to JetBrains Mono families', () => {
    const body = typeStyle('bodyMd');
    expect(body.fontFamily).toBe(theme.fonts.sans);
    expect(body.fontSize).toBe(18);

    const heading = typeStyle('headingLg');
    expect(heading.fontFamily).toBe(theme.fonts.sansBold);
    expect(heading.fontSize).toBe(24);

    const mobileDisplay = typeStyle('displayXl');
    expect(mobileDisplay.fontSize).toBe(40);
  });

  it('keeps Tiny5 for the brand wordmark', () => {
    expect(logoTypeStyle.fontFamily).toBe(theme.fonts.logo);
  });
});
