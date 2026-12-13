import './globals.css';
import { SelectionProvider } from '@/components/selection/SelectionContext';

export const metadata = {
  title: 'VEDHA JEWELZ | Wholesale Digital Catalogue',
  description:
    'VEDHA JEWELZ B2B wholesale jewellery inventory catalogue for retail jeweller consultations and product selection export.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-dvh bg-[#12050D] text-[#F5EFE6] antialiased">
        <SelectionProvider>{children}</SelectionProvider>
      </body>
    </html>
  );
}
