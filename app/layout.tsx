import './globals.css';
import type { Metadata, Viewport } from 'next';
import PWARegister from './PWARegister';

export const metadata: Metadata = {
  title: 'ROUND',
  description: 'ROUND — Mini Soccer Events',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ROUND',
  },
  icons: {
    icon: '/icons/icon.svg?v=round-brand-2',
    shortcut: '/icons/icon.svg?v=round-brand-2',
    apple: '/icons/icon.svg?v=round-brand-2',
  },
};

export const viewport: Viewport = {
  themeColor: '#182E26',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <PWARegister />
        {children}
      </body>
    </html>
  );
}