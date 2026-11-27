import type { Metadata } from 'next';
import { Manrope, DM_Serif_Display } from 'next/font/google';
import { AppProviders } from '@/components/providers/AppProviders';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
});

const dmSerif = DM_Serif_Display({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-dm-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'The Hidden Gems',
    template: '%s · The Hidden Gems',
  },
  description:
    'Discover and share worthwhile places through real experiences from people around the world.',
  icons: {
    icon: [{ url: '/favicon.ico' }, { url: '/logo.jpg', type: 'image/jpeg' }],
    apple: '/logo.jpg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${dmSerif.variable}`} suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
