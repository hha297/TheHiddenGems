import type { Metadata } from 'next';
import { AppProviders } from '@/components/providers/AppProviders';
import { logoFont, primaryFont } from '@/lib/fonts';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'The Hidden Gems',
    template: '%s · The Hidden Gems',
  },
  description:
    'Discover and share worthwhile places through real experiences from people around the world.',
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
