'use client';
import { ThemeProvider, useTheme } from 'next-themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { useState } from 'react';
import { SocketProvider } from './SocketProvider';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { Toaster } from 'sonner';

/** Toasts follow the site's theme, not the computer's. */
function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster theme={resolvedTheme === 'dark' ? 'dark' : 'light'} richColors position="bottom-right" />;
}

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
            {children}
            <CommandPalette />
            <ThemedToaster />
          </MotionConfig>
        </SocketProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
