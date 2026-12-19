// Guarda de navegação do Clarity (SPA). O `usePathname` só muda DEPOIS que a navegação foi feita e o React rodou o efeito; nesse intervalo o Clarity já viu
// o `history.pushState` e gravou o primeiro quadro da página excluída (/admin, /dashboard, /auth…). Este guarda intercepta o pushState/replaceState e manda
// parar o Clarity ANTES de a navegação para uma rota excluída chegar a ele. Função pura (recebe o `history`), por isso testável sem navegador.
import { isClarityExcludedPath } from '@/lib/clarity';

type HistoriaMinima = { pushState: (...a: any[]) => void; replaceState: (...a: any[]) => void };

/** Caminho (pathname) de destino de um pushState/replaceState; null se não der para saber. */
export function caminhoDeDestino(url: unknown, base: string): string | null {
  if (url === undefined || url === null || url === '') return null; // sem URL, o endereço não muda
  try { return new URL(String(url), base).pathname; } catch { return null; }
}

/** Envolve pushState e replaceState: se o destino é uma rota excluída, chama `parar()` antes de repassar a chamada. Devolve a função que desfaz. */
export function instalarGuardaDeNavegacao(h: HistoriaMinima, base: string, parar: () => void): () => void {
  const orig = { push: h.pushState, replace: h.replaceState };
  const envolve = (fn: (...a: any[]) => void) =>
    function (this: unknown, ...args: any[]) {
      const destino = caminhoDeDestino(args[2], base);
      if (destino !== null && isClarityExcludedPath(destino)) { try { parar(); } catch { /* sem efeito colateral */ } }
      return fn.apply(this, args);
    };
  h.pushState = envolve(orig.push);
  h.replaceState = envolve(orig.replace);
  return () => { h.pushState = orig.push; h.replaceState = orig.replace; };
}
