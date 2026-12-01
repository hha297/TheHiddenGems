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

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Explicitly allow geolocation for this origin (Locate Me).
          { key: 'Permissions-Policy', value: 'geolocation=(self)' },
        ],
      },
    ];
  },

  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      // Google OAuth avatars
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'lh4.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'lh5.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'lh6.googleusercontent.com',
      },
      // GitHub OAuth avatars
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
    ],
  },
};

export default nextConfig;
