import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import '../../globals.css';
import './admin.css';

const geist = localFont({ src: '../../../../../packages/ui/assets/fonts/Geist-Variable.woff2', weight: '100 900', display: 'swap', variable: '--font-geist' });

// Administration du blog : jamais indexée, jamais en cache public (en-têtes posés aussi dans next.config.ts).
export const metadata: Metadata = { title: { default: 'Administration', template: '%s · Admin Koeda' }, robots: { index: false, follow: false, nocache: true } };
export const viewport: Viewport = { themeColor: '#0e1747', width: 'device-width', initialScale: 1 };
export const dynamic = 'force-dynamic';

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={geist.variable}>
      <body className="adm-body">{children}</body>
    </html>
  );
}
