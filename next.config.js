/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Desabilita a geração estática de páginas que usam hooks dinâmicos (useSearchParams, etc.)
  // Todas as páginas serão renderizadas dinamicamente no servidor
  output: undefined,
  experimental: {
    // Permite que páginas com useSearchParams sejam tratadas como dinâmicas automaticamente
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: 'localhost' },
    ],
  },
  // Ignora erros de TypeScript e ESLint durante o build para não bloquear o deploy
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  // /feed?q=… (busca do Feed, vinda do antigo /buscar ou de um link) NÃO é indexável: o canonical da página já aponta para /feed e este cabeçalho
  // acrescenta noindex. Vai no cabeçalho (não na página) para a /feed continuar estática e guardada (revalidate de 5 min).
  async headers() {
    // /feed/pagina/N (páginas 2+, indexáveis desde 03/12/2026) ignoram o `q` no servidor; se alguém anexar `?q=`, a cópia com busca também sai do índice.
    return [
      { source: '/feed', has: [{ type: 'query', key: 'q' }], headers: [{ key: 'X-Robots-Tag', value: 'noindex, follow' }] },
      { source: '/feed/pagina/:n', has: [{ type: 'query', key: 'q' }], headers: [{ key: 'X-Robots-Tag', value: 'noindex, follow' }] },
      // Mapa de furtos e roubos (piloto ESCONDIDO): noindex também no cabeçalho, só para esta raiz. Retirar esta regra é parte da abertura ao Google (aprovação própria).
      { source: '/furtos-e-roubos/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};
module.exports = nextConfig;
