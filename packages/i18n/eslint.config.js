import { baseConfig } from '@hiddengems/config/eslint/base';

export default [
  ...baseConfig,
  {
    ignores: ['scripts/**'],
  },
];
