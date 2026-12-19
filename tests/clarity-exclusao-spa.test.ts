// Clarity: /admin, /dashboard e /auth não podem ser gravados, nem pela navegação SPA (pushState/replaceState). Chave de desligar desativada por padrão.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { caminhoDeDestino, instalarGuardaDeNavegacao } from '@/lib/clarityNavegacao';
import { clarityDesligadoPorVariavel, isClarityExcludedPath, shouldLoadClarity } from '@/lib/clarity';

const BASE = 'https://backfindr.com/feed';
const fakeHistory = () => {
  const chamadas: string[] = [];
  const h = {
    pushState: (_s: unknown, _t: string, url?: unknown) => { chamadas.push(`push:${String(url)}`); },
    replaceState: (_s: unknown, _t: string, url?: unknown) => { chamadas.push(`replace:${String(url)}`); },
  };
  return { h, chamadas };
};

describe('guarda de navegação SPA', () => {
  it('destino excluído: para o Clarity ANTES de repassar a navegação (ordem provada)', () => {
    for (const rota of ['/admin/dashboard', '/dashboard', '/dashboard/objects/new', '/auth/register', '/auth/login?next=%2Fdashboard', 'https://backfindr.com/admin', '/AUTH/register', '/dashboard/']) {
      const { h, chamadas } = fakeHistory();
      const eventos: string[] = [];
      instalarGuardaDeNavegacao(h, BASE, () => eventos.push('parou'));
      const orig = h.pushState;
      h.pushState({}, '', rota);
      expect(eventos, rota).toEqual(['parou']);
      expect(chamadas, rota).toEqual([`push:${rota}`]);
      expect(typeof orig).toBe('function');
    }
  });
  it('a ordem: «parou» acontece antes da chamada original', () => {
    const ordem: string[] = [];
    const h = { pushState: () => { ordem.push('original'); }, replaceState: () => { ordem.push('original'); } };
    instalarGuardaDeNavegacao(h, BASE, () => ordem.push('parou'));
    h.pushState(); h.replaceState();
    expect(ordem).toEqual(['original', 'original']); // sem URL: nada a parar
    h.pushState({}, '', '/admin/dashboard');
    h.replaceState({}, '', '/auth/register');
    expect(ordem).toEqual(['original', 'original', 'parou', 'original', 'parou', 'original']);
  });
  it('replaceState também é coberto', () => {
    const { h, chamadas } = fakeHistory();
    let n = 0;
    instalarGuardaDeNavegacao(h, BASE, () => { n++; });
    h.replaceState({}, '', '/dashboard');
    expect(n).toBe(1);
    expect(chamadas).toEqual(['replace:/dashboard']);
  });
  it('rotas públicas e URL ausente NÃO param o Clarity', () => {
    const { h } = fakeHistory();
    let n = 0;
    instalarGuardaDeNavegacao(h, BASE, () => { n++; });
    for (const rota of ['/feed', '/flow/lost', '/blog/x', '/administradores', '/dashboardx']) h.pushState({}, '', rota);
    h.pushState({}, '', undefined); h.pushState({}, '', null); h.pushState({}, '', '');
    expect(n).toBe(0);
  });
  it('o piloto /furtos-e-roubos também para o Clarity (excluído no PR do piloto)', () => {
    const { h } = fakeHistory();
    let n = 0;
    instalarGuardaDeNavegacao(h, BASE, () => { n++; });
    h.pushState({}, '', '/furtos-e-roubos/celular/sao-paulo');
    expect(n).toBe(1);
  });
  it('desfaz a instalação', () => {
    const { h } = fakeHistory();
    const p0 = h.pushState;
    const desfaz = instalarGuardaDeNavegacao(h, BASE, () => {});
    expect(h.pushState).not.toBe(p0);
    desfaz();
    expect(h.pushState).toBe(p0);
  });
  it('caminhoDeDestino: relativo, absoluto, com query, inválido', () => {
    expect(caminhoDeDestino('/admin?x=1', BASE)).toBe('/admin');
    expect(caminhoDeDestino('https://backfindr.com/auth/login', BASE)).toBe('/auth/login');
    expect(caminhoDeDestino(undefined, BASE)).toBeNull();
    expect(caminhoDeDestino('http://[', BASE)).toBeNull();
  });
});

describe('exclusões e chave de desligar', () => {
  it('/admin, /dashboard e /auth seguem excluídos (e nunca carregam)', () => {
    for (const p of ['/admin', '/admin/dashboard', '/dashboard', '/dashboard/mapa', '/auth/register', '/auth/login']) {
      expect(isClarityExcludedPath(p)).toBe(true);
      expect(shouldLoadClarity({ projectId: 'abcdef1234', hostname: 'backfindr.com', pathname: p, nodeEnv: 'production' })).toBe(false);
    }
  });
  it('chave de desligar: DESATIVADA por padrão (comportamento atual) e, ligada, nada carrega', () => {
    const ok = { projectId: 'abcdef1234', hostname: 'backfindr.com', pathname: '/feed', nodeEnv: 'production' };
    const antes = process.env.NEXT_PUBLIC_CLARITY_DESLIGADO;
    try {
      delete process.env.NEXT_PUBLIC_CLARITY_DESLIGADO;
      expect(clarityDesligadoPorVariavel()).toBe(false);
      expect(shouldLoadClarity(ok)).toBe(true);
      expect(shouldLoadClarity({ ...ok, desligado: false })).toBe(true);
      process.env.NEXT_PUBLIC_CLARITY_DESLIGADO = '1';
      expect(clarityDesligadoPorVariavel()).toBe(true);
      expect(shouldLoadClarity({ ...ok, desligado: clarityDesligadoPorVariavel() })).toBe(false);
      process.env.NEXT_PUBLIC_CLARITY_DESLIGADO = '0';
      expect(clarityDesligadoPorVariavel()).toBe(false);
    } finally {
      if (antes === undefined) delete process.env.NEXT_PUBLIC_CLARITY_DESLIGADO; else process.env.NEXT_PUBLIC_CLARITY_DESLIGADO = antes;
    }
  });
  it('o carregador instala o guarda ao injetar, trata popstate e vigia reinícios do próprio Clarity em rota excluída', () => {
    const src = readFileSync('src/components/ClarityLoader.tsx', 'utf8');
    expect(src).toContain('instalarGuardaDeNavegacao(window.history, window.location.href, stopClarity)');
    expect(src).toContain("window.addEventListener('popstate'");
    expect(src).toMatch(/window\.clarity\?\.v && isClarityExcludedPath\(window\.location\.pathname\)/);
    expect(src).toContain('window.setInterval(');
    expect(src).toContain('desligado: clarityDesligadoPorVariavel()');
  });
});
