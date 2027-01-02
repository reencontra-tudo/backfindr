import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

// função comum (não vi.fn): o vitest registra o retorno de vi.fn e acusaria a rejeição simulada como erro solto
let impl: (sql: string) => Promise<{ rows: Record<string, unknown>[] }> = async () => ({ rows: [] });
vi.mock('@/lib/db', () => ({ query: (sql: string) => impl(sql) }));

import { GET } from '@/app/api/v1/stats/public/route';

function dbCom(total: string, recentes: Record<string, unknown>[] = []) {
  impl = async (sql: string) => (/COUNT\(\*\)/.test(sql) ? { rows: [{ count: total }] } : { rows: recentes });
}

describe('/api/v1/stats/public: números reais, sem piso nem exemplos', () => {
  beforeEach(() => { impl = async () => ({ rows: [] }); });

  it('contagem abaixo do piso antigo (12.847) devolve o valor real', async () => {
    dbCom('2252');
    const j = await (await GET()).json();
    expect(j.total_objects).toBe(2252);
    dbCom('5');
    expect((await (await GET()).json()).total_objects).toBe(5);
  });

  it('não expõe returned_objects nem recovery_rate_pct', async () => {
    dbCom('2252');
    const j = await (await GET()).json();
    expect(j).not.toHaveProperty('returned_objects');
    expect(j).not.toHaveProperty('recovery_rate_pct');
  });

  it('sem recuperações reais nos últimos 30 dias a lista vem vazia (nada inventado)', async () => {
    dbCom('2252', []);
    expect((await (await GET()).json()).recent_recoveries).toEqual([]);
  });

  it('recuperações reais são repassadas', async () => {
    dbCom('10', [{ title: 'Chaves', category: 'keys', location: { city: 'Santos' }, updated_at: new Date(Date.now() - 3 * 3600e3).toISOString() }]);
    const j = await (await GET()).json();
    expect(j.recent_recoveries).toHaveLength(1);
    expect(j.recent_recoveries[0]).toMatchObject({ title: 'Chaves', city: 'Santos', emoji: '🔑' });
  });

  it('banco falhando: 200, sem número, lista vazia', async () => {
    impl = () => Promise.reject(new Error('db fora'));
    const r = await GET();
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.total_objects).toBeUndefined();
    expect(j.recent_recoveries).toEqual([]);
  });
});

describe('código: nenhum número fixo nem exemplo inventado', () => {
  const rota = readFileSync('src/app/api/v1/stats/public/route.ts', 'utf8');
  const home = readFileSync('src/app/HomeClient.tsx', 'utf8');
  it('rota sem piso, sem FALLBACK e sem os exemplos', () => {
    expect(rota).not.toMatch(/12847|3291|Math\.max\(\s*(totalObjects|returnedObjects)|FALLBACK|recovery_rate_pct|returned_objects|iPhone 14 Pro|Cachorra Mel/);
  });
  it('home sem os números, sem STATS_FALLBACK e sem «recuperações confirmadas»', () => {
    expect(home).not.toMatch(/12847|12\.847|3291|3\.291|STATS_FALLBACK|recovery_rate|returned_objects|recuperações confirmadas|iPhone 14 Pro|Cachorra Mel/);
    expect(home).not.toMatch(/94\s?%\s*(de|das|dos|\b)?(?=.*recupera)/i);
  });
  it('home esconde o bloco sem dado real', () => {
    expect(home).toMatch(/useState<PublicStats \| null>\(null\)/);
    expect(home).toMatch(/\{mostrarProva && \(/);
    expect(home).toMatch(/recuperacoesRecentes\.length > 0 && \(/);
  });
});
