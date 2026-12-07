// Tela «Plano»: lista de ocorrências do seletor de Boost. Banco e autenticação SIMULADOS; nenhuma chamada de pagamento.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';

const st = vi.hoisted(() => ({ linhas: [] as Record<string, unknown>[], falha: false }));
vi.mock('@/lib/db', () => ({
  query: vi.fn(async (sql: string, params: unknown[]) => {
    if (st.falha) throw new Error('banco indisponível (simulado)');
    if (sql.includes('COUNT(*)')) return { rows: [{ count: String(st.linhas.length) }] };
    const [size, offset] = params.slice(-2) as number[];
    return { rows: st.linhas.slice(offset, offset + size) };
  }),
  getClient: vi.fn(),
}));
vi.mock('@/lib/jwt', () => ({ verifyToken: () => ({ sub: 'u1' }), extractTokenFromHeader: () => 't' }));
vi.mock('@/lib/events', () => ({ Events: new Proxy({}, { get: () => () => Promise.resolve() }) }));
vi.spyOn(console, 'error').mockImplementation(() => {});

import { GET } from '@/app/api/v1/objects/route';
import { carregarOcorrenciasParaBoost } from '@/lib/boostOcorrencias';

// A resposta vem da rota de verdade: se o formato dela mudar, estes testes quebram.
const pedidos: string[] = [];
const buscar = (async (url: string, init?: RequestInit) => {
  pedidos.push(url);
  return GET(new NextRequest(`http://localhost${url}`, { headers: init?.headers }));
}) as unknown as typeof fetch;
const resposta = (corpo: unknown, status = 200) => (async () => new Response(JSON.stringify(corpo), { status })) as unknown as typeof fetch;

const linha = (id: string, status: string, latitude: string | null = '-23.55', longitude: string | null = '-46.63') =>
  ({ id, title: id, status, category: 'keys', latitude, longitude, location: null, images: '[]' });

beforeEach(() => { st.linhas = []; st.falha = false; pedidos.length = 0; });

describe('lista do seletor de Boost', () => {
  it('lista carregando: só perdidas e roubadas', async () => {
    st.linhas = [linha('perdida', 'lost'), linha('roubada', 'stolen'), linha('achada', 'found'), linha('devolvida', 'returned'), linha('sem-local', 'lost', null, null)];
    const r = await carregarOcorrenciasParaBoost('t', buscar);
    expect(r.ocorrencias.map((o) => o.id)).toEqual(['perdida', 'roubada', 'sem-local']);
    expect(r.soForaDoBrasil).toBe(false);
  });
  it('lê todas as páginas', async () => {
    st.linhas = Array.from({ length: 130 }, (_, i) => linha(`o${i}`, 'lost'));
    expect((await carregarOcorrenciasParaBoost('t', buscar)).ocorrencias).toHaveLength(130);
    expect(pedidos).toEqual(['/api/v1/objects?size=100&page=1', '/api/v1/objects?size=100&page=2']);
  });
  it('lista vazia: sem erro', async () => {
    expect(await carregarOcorrenciasParaBoost('t', buscar)).toEqual({ ocorrencias: [], soForaDoBrasil: false });
  });
  it('fora do Brasil não é oferecida; quando só há de fora, a tela mostra a mensagem de gratuidade', async () => {
    st.linhas = [linha('ny', 'lost', '40.71', '-74.00'), linha('sp', 'lost')];
    expect((await carregarOcorrenciasParaBoost('t', buscar)).ocorrencias.map((o) => o.id)).toEqual(['sp']);
    st.linhas = [linha('ny', 'stolen', '40.71', '-74.00')];
    expect(await carregarOcorrenciasParaBoost('t', buscar)).toEqual({ ocorrencias: [], soForaDoBrasil: true });
  });
  it.each([
    ['erro do servidor', () => { st.falha = true; return buscar; }],
    ['sessão vencida', () => resposta({ detail: 'Unauthorized' }, 401)],
    ['formato inesperado', () => resposta({ objects: [] })],
    ['sem conexão', () => (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch],
  ])('erro (%s): falha, não vira lista vazia', async (_n, preparar) => {
    await expect(carregarOcorrenciasParaBoost('t', preparar())).rejects.toThrow();
  });
});

describe('tela «Plano»', () => {
  const tela = readFileSync(path.join(__dirname, '../src/app/dashboard/billing/page.tsx'), 'utf8');
  it('usa a lista acima, mostra o erro e compra pela rota do Boost (onde valem a falha segura e a região)', () => {
    expect(tela).toContain('carregarOcorrenciasParaBoost(token)');
    expect(tela).toContain('Não foi possível carregar suas ocorrências.');
    expect(tela).toContain("fetch('/api/v1/boost'");
    expect(tela).not.toContain('/api/v1/objects?limit=');
  });
});
