// Origem do cadastro (first-touch): regras puras, testadas em tests/funil-origem.test.ts.
// Defeito de 20/12/2026: uma visita direta (sem referer) não gravava o cookie; o pedido automático do navegador a /manifest.json
// (que passava pelo matcher e vinha com referer interno) gravava landing_page = '/manifest.json' no lugar da página real.

/** Mesma validação de src/lib/feed/analytics.ts: letras, números, _ e -, até 24 caracteres. */
export const REF_REGEX = /^[a-z0-9_-]{1,24}$/i;

export function refValido(v: string | null | undefined): string | null {
  return v && REF_REGEX.test(v) ? v.toLowerCase() : null;
}

/**
 * Matcher do middleware. Fica de fora: api, _next, e arquivos que não são páginas (manifest, service worker, robots, sitemaps,
 * workbox, .well-known e extensões de arquivo). Páginas continuam todas dentro.
 */
export const MATCHER_MIDDLEWARE =
  '/((?!api|_next/static|_next/image|favicon\\.ico|icons|manifest\\.json|sw\\.js|robots\\.txt|sitemap[^/]*\\.xml|workbox-[^/]*|\\.well-known|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|json|js|css|map|txt|xml|webmanifest|woff|woff2)$).*)';

/**
 * Só PÁGINA conta como primeira visita: navegação do navegador (documento) ou troca de página do próprio site (pedido RSC do Next).
 * Pré-carregamento de link (prefetch) e pedidos de arquivos auxiliares não contam.
 */
export function ehNavegacaoDePagina(h: Headers): boolean {
  if (h.get('next-router-prefetch') || /prefetch/i.test(h.get('purpose') ?? '') || /prefetch/i.test(h.get('sec-purpose') ?? '')) return false;
  if (h.get('rsc') === '1') return true; // troca de página feita pelo Next (client-side)
  const dest = h.get('sec-fetch-dest');
  if (dest) return dest === 'document' && (h.get('sec-fetch-mode') ?? 'navigate') === 'navigate';
  return (h.get('accept') ?? '').includes('text/html'); // navegador sem os cabeçalhos Sec-Fetch
}

/** Se o referer é do próprio site, devolve SÓ o caminho da página de origem (sem host, sem query, até 200 caracteres). */
export function caminhoDaPaginaDeOrigem(referer: string | null, host: string): string | null {
  if (!referer) return null;
  try {
    const u = new URL(referer);
    if (u.host !== host) return null;
    return u.pathname.slice(0, 200);
  } catch { return null; }
}

/** Acrescenta `ref` ao cookie existente SOMENTE se ele ainda não tem um. Devolve o novo valor ou null (nada a fazer / cookie inválido). */
export function acrescentarRef(valorCookie: string, ref: string): string | null {
  try {
    const d = JSON.parse(valorCookie);
    if (!d || typeof d !== 'object' || Array.isArray(d) || d.ref) return null;
    return JSON.stringify({ ...d, ref });
  } catch { return null; }
}

/** Chave desligada por padrão: o ref só é gravado no usuário com ORIGEM_REF_ATIVO=1 e a migration 035 aplicada. */
export function origemRefAtivo(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ORIGEM_REF_ATIVO === '1';
}
