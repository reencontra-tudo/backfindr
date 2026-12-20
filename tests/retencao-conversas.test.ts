// Retenção do conteúdo das conversas: 12 meses após encerrar; NUNCA apaga conversa com denúncia, disputa ou disputa de IMEI aberta; só apaga com RETENCAO_CONVERSAS_ATIVO=1.
// Postgres REAL (pulado sem TEST_DATABASE_URL), banco próprio backfindr_ret_test.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const TEST_DB = process.env.TEST_DATABASE_URL;
vi.hoisted(() => { process.env.CRON_SECRET = 'cron-teste'; const b = process.env.TEST_DATABASE_URL; if (b) process.env.DATABASE_URL = b.replace(/\/[^/?]+$/, '/backfindr_ret_test'); });
vi.spyOn(console, 'error').mockImplementation(() => {});
import { retencaoAtiva, TEXTO_CONTEUDO_REMOVIDO } from '@/lib/retencaoConversas';

describe('sem banco', () => {
  it('só liga com RETENCAO_CONVERSAS_ATIVO=1', () => {
    expect(retencaoAtiva({})).toBe(false); expect(retencaoAtiva({ RETENCAO_CONVERSAS_ATIVO: 'true' })).toBe(false); expect(retencaoAtiva({ RETENCAO_CONVERSAS_ATIVO: '1' })).toBe(true);
  });
  it('a rota exige o CRON_SECRET', async () => {
    const { GET } = await import('@/app/api/v1/cron/retencao-conversas/route');
    expect((await GET(new NextRequest('http://x/api/v1/cron/retencao-conversas'))).status).toBe(401);
    expect((await GET(new NextRequest('http://x/api/v1/cron/retencao-conversas', { headers: { authorization: 'Bearer errado' } }))).status).toBe(401);
  });
});

describe.skipIf(!TEST_DB)('com Postgres real', () => {
  let pool: Pool; let rota: typeof import('@/app/api/v1/cron/retencao-conversas/route');
  const ESQUEMA = `DROP SCHEMA public CASCADE; CREATE SCHEMA public;
    CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text, email text, is_legacy boolean DEFAULT false, is_system_account boolean DEFAULT false);
    CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, title text, status text);`;
  const usuario = async () => { const id = randomUUID(); await pool.query('INSERT INTO users (id) VALUES ($1)', [id]); return id; };
  const conversa = async (o: { estado: string; retencaoDias?: number | null; encerradaHa?: string; disputa?: boolean; denunciadaHa?: string; objectId?: string }) => {
    const [a, d] = [await usuario(), await usuario()]; const id = randomUUID();
    await pool.query(`INSERT INTO conversas (id, achador_id, dono_id, estado, primeira_mensagem, encerrada_em, retencao_ate, em_disputa, denunciada_em, criada_em, object_id)
      VALUES ($1,$2,$3,$4,'Texto de teste da primeira mensagem', CASE WHEN $5::text IS NULL THEN NULL ELSE NOW() - $5::interval END, CASE WHEN $6::int IS NULL THEN NULL ELSE NOW() + ($6::int || ' days')::interval END, $7, CASE WHEN $8::text IS NULL THEN NULL ELSE NOW() - $8::interval END, NOW() - INTERVAL '5 years', $9)`,
      [id, a, d, o.estado, o.encerradaHa ?? null, o.retencaoDias ?? null, !!o.disputa, o.denunciadaHa ?? null, o.objectId ?? null]);
    await pool.query(`INSERT INTO mensagens_conversa (conversa_id, autor_id, texto) VALUES ($1,$2,'oi'),($1,$3,'olá')`, [id, a, d]);
    return id;
  };
  const estado = async (id: string) => ({ msgs: (await pool.query('SELECT COUNT(*)::int AS n FROM mensagens_conversa WHERE conversa_id=$1', [id])).rows[0].n as number, prim: (await pool.query('SELECT primeira_mensagem FROM conversas WHERE id=$1', [id])).rows[0]?.primeira_mensagem as string | undefined });
  const chama = async () => (await rota.GET(new NextRequest('http://x/api/v1/cron/retencao-conversas', { headers: { authorization: 'Bearer cron-teste' } }))).json();

  beforeAll(async () => {
    const adm = new Pool({ connectionString: TEST_DB });
    if ((await adm.query(`SELECT 1 FROM pg_database WHERE datname='backfindr_ret_test'`)).rows.length === 0) await adm.query('CREATE DATABASE backfindr_ret_test');
    await adm.end(); pool = new Pool({ connectionString: process.env.DATABASE_URL }); rota = await import('@/app/api/v1/cron/retencao-conversas/route');
  });
  beforeEach(async () => { await pool.query(ESQUEMA); await pool.query(readFileSync(path.join(__dirname, '../src/db/migrations/025_conversas.sql'), 'utf8')); await pool.query(readFileSync(path.join(__dirname, '../src/db/migrations/032_imei.sql'), 'utf8')); delete process.env.RETENCAO_CONVERSAS_ATIVO; });
  afterAll(async () => { await pool?.end(); delete process.env.RETENCAO_CONVERSAS_ATIVO; });

  it('SEM a chave: só simula, conta e não apaga nada', async () => {
    const vencida = await conversa({ estado: 'encerrada', encerradaHa: '13 months', retencaoDias: -30 });
    const r = await chama(); expect(r).toEqual({ ativo: false, executado: false, conversas: 1, mensagens: 2, preservadas: 0 });
    expect(await estado(vencida)).toEqual({ msgs: 2, prim: 'Texto de teste da primeira mensagem' });
  });
  it('COM a chave: apaga as mensagens e troca o texto da 1ª mensagem das vencidas; a linha da conversa continua', async () => {
    process.env.RETENCAO_CONVERSAS_ATIVO = '1';
    const vencida = await conversa({ estado: 'encerrada', encerradaHa: '13 months', retencaoDias: -30 });
    const recusada = await conversa({ estado: 'recusada', encerradaHa: '14 months', retencaoDias: -60 });
    const r = await chama(); expect(r).toEqual({ ativo: true, executado: true, conversas: 2, mensagens: 4, preservadas: 0 });
    expect(await estado(vencida)).toEqual({ msgs: 0, prim: TEXTO_CONTEUDO_REMOVIDO }); expect(await estado(recusada)).toEqual({ msgs: 0, prim: TEXTO_CONTEUDO_REMOVIDO });
    expect((await pool.query('SELECT estado FROM conversas WHERE id=$1', [vencida])).rows[0].estado).toBe('encerrada');
    expect(await chama()).toEqual({ ativo: true, executado: false, conversas: 0, mensagens: 0, preservadas: 0 });     // idempotente
  });
  it('NUNCA toca em conversa ativa (aguardando/aberta) nem em encerrada dentro do prazo, nem sem prazo gravado', async () => {
    process.env.RETENCAO_CONVERSAS_ATIVO = '1';
    const ids = [await conversa({ estado: 'aguardando', retencaoDias: -999 }), await conversa({ estado: 'aberta', retencaoDias: -999 }),
      await conversa({ estado: 'encerrada', encerradaHa: '2 months', retencaoDias: 300 }), await conversa({ estado: 'encerrada', encerradaHa: '20 months', retencaoDias: null })];
    expect((await chama()).conversas).toBe(0);
    for (const id of ids) expect((await estado(id)).msgs).toBe(2);
  });
  it('denúncia ou disputa: NUNCA apaga, nem com o prazo comum e os 3 anos vencidos; só conta como preservada', async () => {
    process.env.RETENCAO_CONVERSAS_ATIVO = '1';
    const disputaRecente = await conversa({ estado: 'encerrada', encerradaHa: '14 months', retencaoDias: -60, disputa: true });
    const denunciaRecente = await conversa({ estado: 'encerrada', encerradaHa: '14 months', retencaoDias: -60, denunciadaHa: '13 months' });
    const disputaAntiga = await conversa({ estado: 'encerrada', encerradaHa: '40 months', retencaoDias: -900, disputa: true });
    const r = await chama(); expect(r).toEqual({ ativo: true, executado: false, conversas: 0, mensagens: 0, preservadas: 3 });
    for (const id of [disputaRecente, denunciaRecente, disputaAntiga]) expect(await estado(id)).toEqual({ msgs: 2, prim: 'Texto de teste da primeira mensagem' });
  });
  it('retirada a marca de preservação, a conversa volta ao prazo comum e é apagada', async () => {
    process.env.RETENCAO_CONVERSAS_ATIVO = '1';
    const id = await conversa({ estado: 'encerrada', encerradaHa: '14 months', retencaoDias: -60, disputa: true });
    expect((await chama()).conversas).toBe(0);
    await pool.query('UPDATE conversas SET em_disputa = FALSE WHERE id = $1', [id]);
    expect((await chama()).conversas).toBe(1); expect((await estado(id)).msgs).toBe(0);
  });
  it('disputa de IMEI ABERTA no objeto da conversa também preserva (nos dois lados da disputa); revisada libera', async () => {
    process.env.RETENCAO_CONVERSAS_ATIVO = '1';
    const u1 = await usuario(); const u2 = await usuario(); const [o1, o2, o3] = [randomUUID(), randomUUID(), randomUUID()];
    for (const o of [o1, o2, o3]) await pool.query(`INSERT INTO objects (id, user_id, title, status) VALUES ($1,$2,'x','lost')`, [o, u1]);
    await pool.query(`INSERT INTO imei_disputas (imei_hash, object_id, outro_object_id, user_id, outro_user_id) VALUES ($1,$2,$3,$4,$5)`, ['a'.repeat(64), o1, o2, u1, u2]);
    const c1 = await conversa({ estado: 'encerrada', encerradaHa: '14 months', retencaoDias: -60, objectId: o1 });
    const c2 = await conversa({ estado: 'encerrada', encerradaHa: '14 months', retencaoDias: -60, objectId: o2 });
    const c3 = await conversa({ estado: 'encerrada', encerradaHa: '14 months', retencaoDias: -60, objectId: o3 });
    const r = await chama(); expect(r.conversas).toBe(1); expect(r.preservadas).toBe(2);
    expect((await estado(c1)).msgs).toBe(2); expect((await estado(c2)).msgs).toBe(2); expect((await estado(c3)).msgs).toBe(0);
    await pool.query(`UPDATE imei_disputas SET estado = 'revisada', revisada_em = NOW()`);
    expect((await chama()).conversas).toBe(2);
  });
  it('sem a tabela imei_disputas (migration 032 ausente) a rotina continua funcionando', async () => {
    process.env.RETENCAO_CONVERSAS_ATIVO = '1';
    await pool.query('DROP TABLE imei_matches, imei_disputas CASCADE');
    await conversa({ estado: 'encerrada', encerradaHa: '14 months', retencaoDias: -60 });
    expect((await chama()).conversas).toBe(1);
  });
  it('a resposta traz só números (nenhum texto de mensagem)', async () => {
    process.env.RETENCAO_CONVERSAS_ATIVO = '1'; await conversa({ estado: 'encerrada', encerradaHa: '13 months', retencaoDias: -30 });
    expect(JSON.stringify(await chama())).not.toMatch(/Texto de teste|olá|"oi"/);
  });
});
