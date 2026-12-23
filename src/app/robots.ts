import { MetadataRoute } from 'next';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://backfindr.com';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        // Crawlers gerais
        userAgent: '*',
        allow: [
          '/',
          '/map',
          '/buscar',
          '/achei',
          '/perdi',
          '/encontrei',
          '/roubado',
          '/proteger',
          '/pet',
          '/flow/',
          '/objeto/',
          '/blog/',
          '/pricing',
          '/faq',
          '/parceiro',
          '/terms',
          '/privacy',
          // Imagem pública de compartilhamento (og:image da página do objeto): a ÚNICA parte de /api liberada para rastreio. Só este formato e só com
          // `publico=1` (endereço reduzido a bairro e cidade). O cartaz completo (sem `publico=1`) e todo o resto de /api seguem bloqueados pela regra abaixo.
          // Para o Google, a regra mais específica (mais longa) vence a de `/api/`.
          '/api/v1/objects/*/poster?format=vertical&publico=1',
        ],
        disallow: [
          '/dashboard/',
          '/admin/',
          '/api/',
          '/scan/',
          '/u/',
          '/checkout/',
        ],
      },
      {
        // Bloquear GPTBot e outros scrapers de IA
        userAgent: 'GPTBot',
        disallow: ['/'],
      },
      {
        userAgent: 'CCBot',
        disallow: ['/'],
      },
      {
        userAgent: 'anthropic-ai',
        disallow: ['/'],
      },
    ],
    sitemap: [
      `${BASE_URL}/sitemap.xml`,
      `${BASE_URL}/achados-perdidos/sitemap.xml`,
      `${BASE_URL}/furtos-e-roubos/sitemap.xml`,
    ],
    host: BASE_URL,
  };
}
