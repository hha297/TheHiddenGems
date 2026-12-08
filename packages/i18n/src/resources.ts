import type { Resource } from 'i18next';
import type { AppLocale } from './locales.js';

import enCommon from './locales/en/common.json' with { type: 'json' };
import enNavigation from './locales/en/navigation.json' with { type: 'json' };
import enMap from './locales/en/map.json' with { type: 'json' };
import enPlaces from './locales/en/places.json' with { type: 'json' };
import enForms from './locales/en/forms.json' with { type: 'json' };
import enCategories from './locales/en/categories.json' with { type: 'json' };
import enPlaceTypes from './locales/en/placeTypes.json' with { type: 'json' };
import enAuth from './locales/en/auth.json' with { type: 'json' };
import enSocial from './locales/en/social.json' with { type: 'json' };
import enMarketing from './locales/en/marketing.json' with { type: 'json' };

import fiCommon from './locales/fi/common.json' with { type: 'json' };
import fiNavigation from './locales/fi/navigation.json' with { type: 'json' };
import fiMap from './locales/fi/map.json' with { type: 'json' };
import fiPlaces from './locales/fi/places.json' with { type: 'json' };
import fiForms from './locales/fi/forms.json' with { type: 'json' };
import fiCategories from './locales/fi/categories.json' with { type: 'json' };
import fiPlaceTypes from './locales/fi/placeTypes.json' with { type: 'json' };
import fiAuth from './locales/fi/auth.json' with { type: 'json' };
import fiSocial from './locales/fi/social.json' with { type: 'json' };
import fiMarketing from './locales/fi/marketing.json' with { type: 'json' };

import svCommon from './locales/sv/common.json' with { type: 'json' };
import svNavigation from './locales/sv/navigation.json' with { type: 'json' };
import svMap from './locales/sv/map.json' with { type: 'json' };
import svPlaces from './locales/sv/places.json' with { type: 'json' };
import svForms from './locales/sv/forms.json' with { type: 'json' };
import svCategories from './locales/sv/categories.json' with { type: 'json' };
import svPlaceTypes from './locales/sv/placeTypes.json' with { type: 'json' };
import svAuth from './locales/sv/auth.json' with { type: 'json' };
import svSocial from './locales/sv/social.json' with { type: 'json' };
import svMarketing from './locales/sv/marketing.json' with { type: 'json' };

import viCommon from './locales/vi/common.json' with { type: 'json' };
import viNavigation from './locales/vi/navigation.json' with { type: 'json' };
import viMap from './locales/vi/map.json' with { type: 'json' };
import viPlaces from './locales/vi/places.json' with { type: 'json' };
import viForms from './locales/vi/forms.json' with { type: 'json' };
import viCategories from './locales/vi/categories.json' with { type: 'json' };
import viPlaceTypes from './locales/vi/placeTypes.json' with { type: 'json' };
import viAuth from './locales/vi/auth.json' with { type: 'json' };
import viSocial from './locales/vi/social.json' with { type: 'json' };
import viMarketing from './locales/vi/marketing.json' with { type: 'json' };

export const NAMESPACES = [
  'common',
  'navigation',
  'map',
  'places',
  'forms',
  'categories',
  'placeTypes',
  'auth',
  'social',
  'marketing',
] as const;

export type TranslationNamespace = (typeof NAMESPACES)[number];

export const resources = {
  en: {
    common: enCommon,
    navigation: enNavigation,
    map: enMap,
    places: enPlaces,
    forms: enForms,
    categories: enCategories,
    placeTypes: enPlaceTypes,
    auth: enAuth,
    social: enSocial,
    marketing: enMarketing,
  },
  fi: {
    common: fiCommon,
    navigation: fiNavigation,
    map: fiMap,
    places: fiPlaces,
    forms: fiForms,
    categories: fiCategories,
    placeTypes: fiPlaceTypes,
    auth: fiAuth,
    social: fiSocial,
    marketing: fiMarketing,
  },
  sv: {
    common: svCommon,
    navigation: svNavigation,
    map: svMap,
    places: svPlaces,
    forms: svForms,
    categories: svCategories,
    placeTypes: svPlaceTypes,
    auth: svAuth,
    social: svSocial,
    marketing: svMarketing,
  },
  vi: {
    common: viCommon,
    navigation: viNavigation,
    map: viMap,
    places: viPlaces,
    forms: viForms,
    categories: viCategories,
    placeTypes: viPlaceTypes,
    auth: viAuth,
    social: viSocial,
    marketing: viMarketing,
  },
} as const satisfies Record<AppLocale, Resource>;
