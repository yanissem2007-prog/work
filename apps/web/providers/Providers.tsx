'use client';
import { ThemeProvider } from 'next-themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { useState } from 'react';
import { SocketProvider } from './SocketProvider';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { ServerWaking } from '@/components/layout/ServerWaking';
import { Toaster } from 'sonner';

export function Providers({ children }: { children: React.ReactNode }) {
  const [qc] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } }
      })
  );
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      <QueryClientProvider client={qc}>
        <SocketProvider>
          {/* Calm UI by design: Framer keeps only opacity changes, no sliding. */}
          <MotionConfig reducedMotion="always">
            <ServerWaking />
            {children}
            <CommandPalette />
            <Toaster theme="system" richColors position="bottom-right" />
          </MotionConfig>
        </SocketProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
