import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'WORK — Where careers take shape',
    short_name: 'WORK',
    description: 'Jobs, network, communities, AI and CV in one place. Built in Algeria.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0a1024',
    theme_color: '#0a1024',
    orientation: 'portrait-primary',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ],
    categories: ['social', 'productivity', 'business']
  };
}
