import type { Metadata } from 'next';
import '@fontsource-variable/montserrat';
import './globals.css';
import { AuthProvider } from '@/lib/auth/context';
import { AppShell } from '@/components/layout/app-shell';
import { Toaster } from '@/components/ui/sonner';

export const metadata: Metadata = {
  title: 'JACOH Corporation | Enterprise System Admin',
  description: 'Centralized Company Owner / Administrator Portal for JACOH Corporation Multi-Organization Systems',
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
