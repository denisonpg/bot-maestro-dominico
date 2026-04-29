import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pintintín Online RD - Dominó Multijugador',
  description: 'La mejor plataforma de dominó online al estilo dominicano. Juega Pintintín, Dominó Dominicano y más modos en tiempo real.',
  keywords: 'dominó, pintintín, juego online, república dominicana, multijugador, dominó dominicano, juego de mesa',
  authors: [{ name: 'Pintintín Online RD' }],
  creator: 'Pintintín Online RD',
  publisher: 'Pintintín Online RD',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'es_DO',
    url: 'https://frontend-phi-nine-74.vercel.app',
    siteName: 'Pintintín Online RD',
    title: 'Pintintín Online RD - Dominó Multijugador',
    description: 'La mejor plataforma de dominó online al estilo dominicano. Juega Pintintín, Dominó Dominicano y más modos en tiempo real.',
    images: [
      {
        url: 'https://frontend-phi-nine-74.vercel.app/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Pintintín Online RD - El dominó más duro de República Dominicana',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pintintín Online RD - Dominó Multijugador',
    description: 'La mejor plataforma de dominó online al estilo dominicano. Juega Pintintín, Dominó Dominicano y más modos en tiempo real.',
    images: ['https://frontend-phi-nine-74.vercel.app/og-image.png'],
    creator: '@pintintinrd',
  },
  alternates: {
    canonical: 'https://frontend-phi-nine-74.vercel.app',
  },
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#0a0e1a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-DO">
      <head>
        <link rel="icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="format-detection" content="telephone=no" />
      </head>
      <body className="min-h-screen bg-pintin-dark">
        {children}
      </body>
    </html>
  );
}
