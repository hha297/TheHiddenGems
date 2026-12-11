import Svg, { Path, Polygon, Rect } from 'react-native-svg';
import type { AppLocale } from '@hiddengems/i18n';

/** Inline SVG flags — emoji flags often render as letters on Windows. */
export function LocaleFlag({
  locale,
  width = 21,
  height = 14,
}: {
  locale: AppLocale;
  width?: number;
  height?: number;
}) {
  switch (locale) {
    case 'en':
      return (
        <Svg width={width} height={height} viewBox="0 0 60 30">
          <Rect width="60" height="30" fill="#012169" />
          <Path d="M0 0 L60 30 M60 0 L0 30" stroke="#fff" strokeWidth="6" />
          <Path d="M0 0 L60 30 M60 0 L0 30" stroke="#C8102E" strokeWidth="2.5" />
          <Path d="M30 0 V30 M0 15 H60" stroke="#fff" strokeWidth="10" />
          <Path d="M30 0 V30 M0 15 H60" stroke="#C8102E" strokeWidth="6" />
        </Svg>
      );
    case 'fi':
      return (
        <Svg width={width} height={height} viewBox="0 0 18 11">
          <Rect width="18" height="11" fill="#fff" />
          <Rect x="5" width="3" height="11" fill="#002F6C" />
          <Rect y="4" width="18" height="3" fill="#002F6C" />
        </Svg>
      );
    case 'sv':
      return (
        <Svg width={width} height={height} viewBox="0 0 16 10">
          <Rect width="16" height="10" fill="#006AA7" />
          <Rect x="5" width="2" height="10" fill="#FECC00" />
          <Rect y="4" width="16" height="2" fill="#FECC00" />
        </Svg>
      );
    case 'vi':
      return (
        <Svg width={width} height={height} viewBox="0 0 30 20">
          <Rect width="30" height="20" fill="#DA251D" />
          <Polygon
            fill="#FFFF00"
            points="15,4 16.2,7.8 20.2,7.8 17,10.2 18.2,14 15,11.6 11.8,14 13,10.2 9.8,7.8 13.8,7.8"
          />
        </Svg>
      );
  }
}
