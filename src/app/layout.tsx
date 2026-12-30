import type { Metadata } from 'next';
import './globals.css';
import { BRAND } from '@/lib/brand';
export const metadata: Metadata = { title: BRAND.name + ' — Admissions workspace', description: BRAND.description, icons: { icon: [{ url: '/kursoflow-icon.png', type: 'image/png', sizes: '512x512' }], shortcut: '/kursoflow-icon.png', apple: '/kursoflow-icon.png' } };
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
