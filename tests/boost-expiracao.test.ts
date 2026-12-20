// Encerramento dos Boosts vencidos: só mexe em vencidos; mapa ignora Boost vencido; falha da função não derruba o cron; desligado (padrão), nada muda.
// Usa um schema descartável no Postgres de teste (TEST_DATABASE_URL); nenhuma tabela real é tocada.
import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readFileSync } from 'node:fs';
import pg from 'pg';

const URL = process.env.TEST_DATABASE_URL;
const SCHEMA = `bfboost_${Math.random().toString(36).slice(2, 8)}`;
const h = vi.hoisted(() => ({ client: null as null | { query: (s: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }> }, ordem: [] as string[], falha: false }));
vi.mock('@/lib/db', () => ({
  query: async (sql: string, params?: unknown[]) => {
    if (h.client) return h.client.query(sql, params);
    h.ordem.push('consulta'); return { rows: [], rowCount: 0 };
  },
}));
vi.mock('@/lib/events', () => ({ Events: new Proxy({}, { get: () => async () => undefined }), recordEvent: async () => undefined }));
vi.spyOn(console, 'log').mockImplementation(() => {});
const erros = vi.spyOn(console, 'error').mockImplementation(() => {});

describe.skipIf(!URL)('encerrarBoostsVencidos (Postgres de teste, schema descartável)', () => {
  let c: pg.Client;
  beforeAll(async () => {
    c = new pg.Client({ connectionString: URL }); await c.connect();
    await c.query(`CREATE SCHEMA ${SCHEMA}`); await c.query(`SET search_path TO ${SCHEMA}`);
    await c.query(`CREATE TABLE objects (id TEXT PRIMARY KEY, is_boosted BOOLEAN DEFAULT false, boost_expires_at TIMESTAMPTZ, updated_at TIMESTAMPTZ DEFAULT '2026-01-01T00:00:00Z')`);
    await c.query(`CREATE TABLE boosts (id TEXT PRIMARY KEY, status VARCHAR(20), active BOOLEAN DEFAULT true, expires_at TIMESTAMPTZ, updated_at TIMESTAMPTZ DEFAULT '2026-01-01T00:00:00Z')`);
    h.client = c as never;
  });
  afterAll(async () => { h.client = null; await c.query(`DROP SCHEMA ${SCHEMA} CASCADE`); await c.end(); });
  beforeEach(async () => {
    await c.query('TRUNCATE objects, boosts');
    await c.query(`INSERT INTO objects (id, is_boosted, boost_expires_at) VALUES
      ('vencido', true, NOW() - interval '1 day'), ('vigente', true, NOW() + interval '3 days'), ('sem-data', true, NULL), ('nunca', false, NULL), ('vencido-ja-falso', false, NOW() - interval '9 days')`);
    await c.query(`INSERT INTO boosts (id, status, expires_at) VALUES
      ('b-vencido', 'active', NOW() - interval '2 days'), ('b-vigente', 'active', NOW() + interval '2 days'), ('b-sem-data', 'active', NULL), ('b-pendente', 'pending', NOW() - interval '5 days'), ('b-ja-expirado', 'expired', NOW() - interval '5 days')`);
  });

  it('só mexe em vencidos: objeto vencido vira is_boosted=false; boost vencido vira expired; o resto fica exatamente como estava', async () => {
    const { encerrarBoostsVencidos } = await vi.importActual<typeof import('@/lib/boostExpiracao')>('@/lib/boostExpiracao');
    expect(await encerrarBoostsVencidos()).toEqual({ objetos: 1, boosts: 1 });
    const o = Object.fromEntries((await c.query('SELECT id, is_boosted FROM objects')).rows.map((r) => [r.id, r.is_boosted]));
    expect(o).toEqual({ vencido: false, vigente: true, 'sem-data': true, nunca: false, 'vencido-ja-falso': false });
    const b = Object.fromEntries((await c.query('SELECT id, status, active FROM boosts')).rows.map((r) => [r.id, `${r.status}/${r.active}`]));
    // só o vencido muda (status expired E active=false); todos os outros ficam exatamente como estavam (active continua true)
    expect(b).toEqual({ 'b-vencido': 'expired/false', 'b-vigente': 'active/true', 'b-sem-data': 'active/true', 'b-pendente': 'pending/true', 'b-ja-expirado': 'expired/true' });
  });
  it('não toca em updated_at do objeto nem em boost_expires_at (a ordenação e o histórico ficam intactos); segunda rodada não muda nada', async () => {
    const { encerrarBoostsVencidos } = await vi.importActual<typeof import('@/lib/boostExpiracao')>('@/lib/boostExpiracao');
    const antes = (await c.query(`SELECT id, boost_expires_at, updated_at FROM objects ORDER BY id`)).rows;
    await encerrarBoostsVencidos(); const aposB = (await c.query(`SELECT id, status, active, expires_at, updated_at FROM boosts ORDER BY id`)).rows;
    expect((await c.query(`SELECT id, boost_expires_at, updated_at FROM objects ORDER BY id`)).rows).toEqual(antes);
    expect(await encerrarBoostsVencidos()).toEqual({ objetos: 0, boosts: 0 });
    expect((await c.query(`SELECT id, status, active, expires_at, updated_at FROM boosts ORDER BY id`)).rows).toEqual(aposB);   // segunda rodada não muda nada
  });
  it('o mapa ignora Boost vencido: a ordenação do arquivo real põe o vigente primeiro e o vencido junto dos demais', async () => {
    const src = readFileSync('src/app/api/v1/objects/map/route.ts', 'utf8');
    const caso = src.match(/CASE WHEN is_boosted = true[^\n]*END ASC/)![0];
    expect(caso).toContain('boost_expires_at > NOW()');
    const ids = (await c.query(`SELECT id FROM objects ORDER BY ${caso}, id`)).rows.map((r) => r.id);
    expect(ids.slice(0, 2)).toEqual(['sem-data', 'vigente']);    // vigentes (e sem data, que vale como antes) primeiro
    expect(ids.indexOf('vencido')).toBeGreaterThan(1);           // o vencido NÃO está mais entre os priorizados
  });
});

describe('cron/matching com o encerramento de Boosts vencidos', () => {
  let GET: (r: NextRequest) => Promise<Response>;
  const req = () => new NextRequest('http://localhost/api/v1/cron/matching', { headers: { authorization: 'Bearer cron-teste' } });
  const corpo = async () => { const j = await (await GET(req())).json(); delete j.duration_ms; return j; };
  vi.mock('@/lib/boostExpiracao', () => ({ encerrarBoostsVencidos: async () => { h.ordem.push('encerramento'); if (h.falha) throw Object.assign(new Error('falha simulada'), { name: 'ErroDeTeste' }); return { objetos: 0, boosts: 0 }; } }));
  beforeAll(async () => { process.env.CRON_SECRET = 'cron-teste'; ({ GET } = await import('@/app/api/v1/cron/matching/route')); });
  beforeEach(() => { h.client = null; h.ordem.length = 0; h.falha = false; erros.mockClear(); process.env.MATCHING_ATIVO = '1'; delete process.env.BOOST_EXPIRACAO_ATIVO; });
  afterEach(() => { delete process.env.MATCHING_ATIVO; delete process.env.BOOST_EXPIRACAO_ATIVO; });

  it('desligado (padrão): a função NÃO é chamada e a resposta é a de sempre', async () => {
    expect(await corpo()).toEqual({ ok: true, objects_processed: 0, matches_created: 0, next_run_in_minutes: 15 }); expect(h.ordem).not.toContain('encerramento');
  });
  it('ligado: roda uma vez, por último, e a resposta tem os mesmos campos', async () => {
    const sem = await corpo(); h.ordem.length = 0; process.env.BOOST_EXPIRACAO_ATIVO = '1';
    expect(await corpo()).toEqual(sem); expect(h.ordem.filter((x) => x === 'encerramento')).toHaveLength(1); expect(h.ordem.indexOf('encerramento')).toBe(h.ordem.length - 1);
  });
  it('falha da função NÃO derruba o cron: 200, mesma resposta, erro registrado sem dado', async () => {
    const normal = await corpo(); process.env.BOOST_EXPIRACAO_ATIVO = '1'; h.falha = true;
    const res = await GET(req()); expect(res.status).toBe(200); const j = await res.json(); delete j.duration_ms; expect(j).toEqual(normal);
    const log = JSON.stringify(erros.mock.calls); expect(log).toContain('encerramento de Boosts vencidos falhou'); expect(log).toContain('ErroDeTeste'); expect(log).not.toContain('falha simulada');
  });
});
