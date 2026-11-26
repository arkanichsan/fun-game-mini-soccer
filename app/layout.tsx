import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Fun Game Mini Soccer', description: 'Registrasi fun game mini soccer' };
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="id"><body>{children}</body></html>; }
