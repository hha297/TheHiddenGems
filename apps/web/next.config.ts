import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@hiddengems/api',
    '@hiddengems/categories',
    '@hiddengems/core',
    '@hiddengems/design-tokens',
    '@hiddengems/i18n',
    '@hiddengems/schemas',
    '@hiddengems/types',
  ],

  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
  },
};

export default nextConfig;
