import { NextRequest, NextResponse } from 'next/server';
import { acrescentarRef, caminhoDaPaginaDeOrigem, ehNavegacaoDePagina, refValido } from '@/lib/origemCadastro';
import { colaboradoresAtivo, rotaDeColaborador } from '@/lib/colaboradores/rota';

const COOKIE_NAME = 'bf_acquisition';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 90; // 90 dias

// Páginas de sucesso de login que, em versões antigas, recebiam os tokens na query. Hoje os tokens
// vão em cookie; se um link antigo chegar com eles, a query é descartada (os valores são ignorados)
// por redirect no servidor, antes de qualquer renderização, para que PostHog, GA4, Clarity e
// gravação de sessão nunca vejam a URL com token.
const LEGACY_TOKEN_QUERY_PATHS = ['/auth/google-success', '/auth/magic-success'];
const TOKEN_QUERY_PARAMS = ['access_token', 'refresh_token'];

export function middleware(request: NextRequest) {
  if (
    LEGACY_TOKEN_QUERY_PATHS.includes(request.nextUrl.pathname) &&
    TOKEN_QUERY_PARAMS.some((p) => request.nextUrl.searchParams.has(p))
  ) {
    const clean = request.nextUrl.clone();
    TOKEN_QUERY_PARAMS.forEach((p) => clean.searchParams.delete(p));
    return NextResponse.redirect(clean);
  }

  // Programa de Colaboradores (E0): `/@nome` → rota interna `/colaborador/nome`. Só com COLABORADORES_ATIVO=1; desligado, este bloco não faz nada
  // e o caminho abaixo é exatamente o de antes (o cookie de origem continua sendo gravado com o caminho ORIGINAL).
  let response = NextResponse.next();
  if (colaboradoresAtivo()) {
    const rota = rotaDeColaborador(request.nextUrl.pathname);
    if (rota?.tipo === 'minusculas') {
      const destino = request.nextUrl.clone();
      destino.pathname = `/@${rota.slug}`;
      return NextResponse.redirect(destino, 308);
    }
    if (rota?.tipo === 'reescrever') {
      const destino = request.nextUrl.clone();
      destino.pathname = `/colaborador/${rota.slug}`;
      response = NextResponse.rewrite(destino);
    }
  }

  // First-touch attribution: só grava se ainda não existir o cookie.
  // Só PÁGINAS contam (navegação do navegador ou troca de página do próprio site): pedidos de arquivos auxiliares
  // (manifest, service worker, etc.) e pré-carregamentos de link não gravam a primeira visita (ver origemCadastro.ts).
  const { searchParams, pathname } = request.nextUrl;
  if (!ehNavegacaoDePagina(request.headers)) return response;

  const ref = refValido(searchParams.get('ref'));
  const existing = request.cookies.get(COOKIE_NAME);
  if (existing) {
    // O cookie já existe: nada da primeira visita muda. Só se acrescenta o ref (marcador do botão de uma página nossa) se ainda não houver um.
    if (ref) {
      const atualizado = acrescentarRef(existing.value, ref);
      if (atualizado) response.cookies.set(COOKIE_NAME, atualizado, { maxAge: COOKIE_MAX_AGE, path: '/', sameSite: 'lax' });
    }
    return response;
  }

  const utm_source   = searchParams.get('utm_source');
  const utm_medium   = searchParams.get('utm_medium');
  const utm_campaign = searchParams.get('utm_campaign');
  const utm_content  = searchParams.get('utm_content');
  const utm_term     = searchParams.get('utm_term');
  const referrer     = request.headers.get('referer') || null;

  // Só grava cookie se houver pelo menos um sinal de origem (o ref de uma página nossa também é um sinal)
  const hasSignal = utm_source || utm_medium || utm_campaign || utm_content || utm_term || referrer || ref;
  if (!hasSignal) return response;

  // Chegou por botão de uma página do próprio site (ex.: /furtos-e-roubos → /flow/protect?ref=...): a primeira página vista é a de ORIGEM
  // (só o caminho, nunca a URL inteira) e o referrer interno não é origem de verdade.
  const origemInterna = ref ? caminhoDaPaginaDeOrigem(referrer, request.nextUrl.host) : null;

  const data = {
    utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    referrer: origemInterna ? null : referrer,
    landing_page: origemInterna ?? pathname,
    ...(ref ? { ref } : {}),
  };

  response.cookies.set(COOKIE_NAME, JSON.stringify(data), {
    maxAge: COOKIE_MAX_AGE,
    path: '/',
    sameSite: 'lax',
  });

  return response;
}

export const config = {
  // Next exige texto literal aqui. É IDÊNTICO a MATCHER_MIDDLEWARE de origemCadastro.ts (um teste confere os dois).
  // Fora do middleware: api, _next, ícones e arquivos que não são páginas (manifest, service worker, robots, sitemaps...).
  matcher: [
    '/((?!api|_next/static|_next/image|favicon\\.ico|icons|manifest\\.json|sw\\.js|robots\\.txt|sitemap[^/]*\\.xml|workbox-[^/]*|\\.well-known|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|json|js|css|map|txt|xml|webmanifest|woff|woff2)$).*)',
  ],
};
