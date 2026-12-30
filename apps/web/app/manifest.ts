import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'WORK',
    short_name: 'WORK',
    description: 'Jobs by wilaya, a CV builder and a plan to land the role.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffcb05',
    theme_color: '#ffcb05',
    orientation: 'portrait-primary',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
    categories: ['social', 'productivity', 'business']
  };
}
