import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import Providers from './providers';
import { Toaster } from '@/components/ui/toaster';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Shop Assist — Costa Rica Grocery Price Comparison',
  description:
    'Compare grocery prices across Maxi Palí, Auto Mercado, Más x Menos, PriceSmart and Walmart, scan barcodes, and share shopping lists with your family.',
  applicationName: 'Shop Assist',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f7f9' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1311' },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('themePreference')||localStorage.getItem('theme')||'light';var r=p==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):(p==='dark'?'dark':'light');var el=document.documentElement;el.setAttribute('data-theme',r);if(r==='dark'){el.classList.add('dark');}else{el.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="light" className={jakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className={`${jakarta.className} bg-[var(--canvas)] text-[var(--ink)]`}>
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
