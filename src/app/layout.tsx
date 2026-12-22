import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title:'ClassPilot — Institute workspace', description:'A workspace for institute enquiries, conversations and follow-ups.' };
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
