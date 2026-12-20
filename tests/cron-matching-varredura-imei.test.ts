// Cron de matching + varredura do IMEI: desligado, nada muda; ligado, a varredura roda DEPOIS do trabalho de sempre; erro da varredura não derruba o matching.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

const h = vi.hoisted(() => ({ ordem: [] as string[], varrer: null as null | (() => Promise<unknown>) }));
vi.mock('@/lib/db', () => ({ query: async (sql: string) => { h.ordem.push(/ORDER BY|matching_completed|FROM objects/i.test(sql) ? 'consulta-matching' : 'consulta'); return { rows: [] }; } }));
vi.mock('@/lib/imei/varredura', () => ({ varrerImeisRecentes: async () => { h.ordem.push('varredura'); if (h.varrer) return h.varrer(); return { objetos: 0, avisos: 0 }; } }));
vi.mock('@/lib/events', () => ({ Events: new Proxy({}, { get: () => async () => undefined }), recordEvent: async () => undefined }));
const erros = vi.spyOn(console, 'error').mockImplementation(() => {});
vi.spyOn(console, 'log').mockImplementation(() => {});

const SEGREDOS = { IMEI_CHAVE_CIFRAGEM: randomBytes(32).toString('base64'), IMEI_HASH_SECRET: randomBytes(24).toString('hex') };
const CHAVES = ['IMEI_MATCH_ATIVO', 'MATCHING_ATIVO', 'MENSAGENS_ATIVO', 'IMEI_CHAVE_CIFRAGEM', 'IMEI_HASH_SECRET'];
let GET: (r: NextRequest) => Promise<Response>;
const req = () => new NextRequest('http://localhost/api/v1/cron/matching', { headers: { authorization: 'Bearer cron-teste' } });
const corpo = async () => { const j = await (await GET(req())).json(); delete j.duration_ms; return j; };
const ligar = (extra: Record<string, string> = {}) => { for (const k of CHAVES) delete process.env[k]; Object.assign(process.env, { MATCHING_ATIVO: '1', ...extra }); };

beforeAll(async () => { process.env.CRON_SECRET = 'cron-teste'; ({ GET } = await import('@/app/api/v1/cron/matching/route')); });
beforeEach(() => { h.ordem.length = 0; h.varrer = null; erros.mockClear(); });
afterEach(() => { for (const k of CHAVES) delete process.env[k]; });

const COMPLETO = { IMEI_MATCH_ATIVO: '1', MENSAGENS_ATIVO: '1', ...SEGREDOS };

describe('cron/matching com a varredura do IMEI', () => {
  it('flag desligada (ou incompleta): a varredura NÃO é chamada e a resposta é a de sempre', async () => {
    const esperado = { ok: true, objects_processed: 0, matches_created: 0, next_run_in_minutes: 15 };
    ligar(); expect(await corpo()).toEqual(esperado);
    for (const quebra of [{ ...COMPLETO, IMEI_MATCH_ATIVO: '0' }, { ...COMPLETO, MENSAGENS_ATIVO: '0' }, { ...COMPLETO, IMEI_HASH_SECRET: 'curto' }, { ...COMPLETO, IMEI_CHAVE_CIFRAGEM: 'x' }, { IMEI_MATCH_ATIVO: '1', MENSAGENS_ATIVO: '1' }]) {
      ligar(quebra); expect(await corpo()).toEqual(esperado);
    }
    expect(h.ordem).not.toContain('varredura');
  });
  it('MATCHING_ATIVO desligado: nada roda, nem a varredura, e a resposta é a de sempre', async () => {
    for (const k of CHAVES) delete process.env[k]; Object.assign(process.env, { ...COMPLETO });
    const j = await (await GET(req())).json();
    expect(j).toMatchObject({ ok: true, ativo: false, objects_processed: 0, matches_created: 0 }); expect(h.ordem).toEqual([]);
  });
  it('flag ligada: a varredura roda uma vez, DEPOIS do trabalho de sempre, e a resposta tem os MESMOS campos', async () => {
    ligar({}); const sem = await corpo(); h.ordem.length = 0;
    ligar(COMPLETO); const com = await corpo();
    expect(com).toEqual(sem);
    expect(h.ordem.filter((x) => x === 'varredura')).toHaveLength(1);
    expect(h.ordem.indexOf('varredura')).toBe(h.ordem.length - 1);                       // por último
  });
  it('varredura que lança erro NÃO derruba o matching: 200, mesma resposta; o erro é registrado sem dado', async () => {
    ligar({}); const normal = await corpo();
    ligar(COMPLETO); h.varrer = async () => { throw Object.assign(new Error('falha com 490154203237518 e fulano@x.com'), { name: 'ErroDeTeste' }); };
    const res = await GET(req()); expect(res.status).toBe(200);
    const j = await res.json(); delete j.duration_ms; expect(j).toEqual(normal);
    const log = JSON.stringify(erros.mock.calls); expect(log).toContain('varredura do IMEI falhou'); expect(log).toContain('ErroDeTeste');
    expect(log).not.toMatch(/490154203237518|fulano@x\.com/);
  });
  it('sem o segredo do cron continua 401, e a rota manual cron/imei-match segue exigindo o segredo e sem agendamento no repositório', async () => {
    const r = await GET(new NextRequest('http://localhost/x', { headers: { authorization: 'Bearer errado' } })); expect(r.status).toBe(401);
    expect(readFileSync('src/app/api/v1/cron/imei-match/route.ts', 'utf8')).toContain('Bearer ${secret}');
    expect(readFileSync('vercel.json', 'utf8')).not.toMatch(/crons|imei-match/);
  });
  it('o diff do cron só acrescenta o bloco da varredura (nada do trabalho de sempre foi alterado)', () => {
    const s = readFileSync('src/app/api/v1/cron/matching/route.ts', 'utf8');
    expect(s).toMatch(/await awaitSends\(pendingSends[^\n]*\n\n    \/\/ Varredura do IMEI[\s\S]*?\n    const durationMs/);
    expect(s.match(/varrerImeisRecentes\(/g)).toHaveLength(1);
  });
});
