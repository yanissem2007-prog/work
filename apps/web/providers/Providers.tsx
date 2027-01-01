'use client';
import { ThemeProvider, useTheme } from 'next-themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { useState } from 'react';
import { SocketProvider } from './SocketProvider';
import { Toaster } from 'sonner';
import { useTranslations } from 'next-intl';

/** Toasts follow the site's theme, not the computer's. */
function ThemedToaster() {
  const t = useTranslations('notifications');
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      containerAriaLabel={t('title')}
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      richColors
      position="bottom-right"
    />
  );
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
            <ThemedToaster />
          </MotionConfig>
        </SocketProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
