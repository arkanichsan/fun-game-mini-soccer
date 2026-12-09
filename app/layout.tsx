import './globals.css';
import type { Metadata, Viewport } from 'next';
import PWARegister from './PWARegister';

export const metadata: Metadata = {
  title: 'Fun Game Mini Soccer',
  description: 'Registrasi fun game mini soccer',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Fun Game',
  },
  icons: {
    icon: '/icons/icon.svg',
    shortcut: '/icons/icon.svg',
    apple: '/icons/icon.svg?v=mini-pitch-2',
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