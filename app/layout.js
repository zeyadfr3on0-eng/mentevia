import './globals.css';

const title = 'Mentevia | مساحتك الهادئة لفهم نفسك';
const description = 'فحص مبدئي هادئ وسري لمشاعرك، وليس تشخيصًا.';
const base = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000';
export const metadata = {
  metadataBase: new URL(base),
  title, description,
  icons: { icon: '/brand/mentevia-favicon.svg', apple: '/apple-icon.png' },
  openGraph: { title, description, locale: 'ar_EG', type: 'website', images: [{ url: '/og.png', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image', title, description, images: ['/og.png'] }
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#221325' };

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preload" href="/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/el-messiri-arabic-700-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
