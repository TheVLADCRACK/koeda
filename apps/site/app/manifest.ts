import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Koeda',
    short_name: 'Koeda',
    description: "Le logiciel des agences de livraison en Afrique : commandes, livreurs, caisse et reversements.",
    start_url: '/',
    display: 'browser',
    background_color: '#ffffff',
    theme_color: '#2B44D9',
    lang: 'fr',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }, { src: '/brand/koeda-icon-brand.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
