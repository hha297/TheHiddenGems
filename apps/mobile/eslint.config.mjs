import { reactNativeConfig } from '@hiddengems/config/eslint/react-native';
import globals from 'globals';

export default [
  ...reactNativeConfig,
  {
    files: ['babel.config.js', 'metro.config.js'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      'no-undef': 'off',
    },
  },
];

