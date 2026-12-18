import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/montserrat';
import './globals.css';
import { AuthProvider } from '@/lib/auth/context';
import { AppShell } from '@/components/layout/app-shell';
import { Toaster } from '@/components/ui/sonner';

export const viewport: Viewport = {
  themeColor: '#5A1A2E',
};

export const metadata: Metadata = {
  title: 'JACOH Corporation | Enterprise System Admin',
  description: 'Centralized Company Owner / Administrator Portal for JACOH Corporation Multi-Organization Systems',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/jacoh-emblem-badge.png', type: 'image/png' },
    ],
    apple: '/jacoh-emblem-badge.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F5EFE6] text-[#2B1A1F] font-sans antialiased selection:bg-[#D4622B] selection:text-white">
        <AuthProvider>
          <AppShell>{children}</AppShell>
          <Toaster richColors position="top-right" />
        </AuthProvider>
      </body>
    </html>
  );
}
