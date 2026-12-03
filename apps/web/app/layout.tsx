import type { Metadata } from 'next';
import { AppProviders } from '@/components/providers/AppProviders';
import { logoFont, primaryFont } from '@/lib/fonts';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://thehiddengems.net';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'The Hidden Gems',
    template: '%s · The Hidden Gems',
  },
  description:
    'Discover nature spots, local favorites, useful places, and overlooked corners on a community-powered map.',
  openGraph: {
    siteName: 'The Hidden Gems',
    type: 'website',
  },
  icons: {
    icon: [{ url: '/favicon.ico' }, { url: '/logo.png', type: 'image/png' }],
    apple: '/logo.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${primaryFont.variable} ${logoFont.variable} antialiased`}
      suppressHydrationWarning
    >
      <body className={`${primaryFont.className} min-h-screen`}>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
