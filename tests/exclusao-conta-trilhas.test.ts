// Migration 039: excluir uma conta não pode esbarrar nas trilhas imutáveis, na revisão de sinal público nem na tentativa de contato.
// Postgres REAL (pulado sem TEST_DATABASE_URL), em banco próprio, com as migrations do repositório sobre tabelas mínimas.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const TEST_DB = process.env.TEST_DATABASE_URL;
const MIG = (arquivo: string) => readFileSync(path.join(__dirname, '../src/db/migrations', arquivo), 'utf8');
const M039 = '039_exclusao_conta_trilhas.sql';
// A reversão é a que está escrita no próprio arquivo (bloco comentado entre BEGIN e COMMIT).
const reversao = () => {
  const linhas = MIG(M039).split('REVERSÃO')[1].split('\n').map((l) => l.replace(/^--\s{0,3}/, ''));
  return linhas.slice(linhas.findIndex((l) => l === 'BEGIN;'), linhas.findIndex((l) => l === 'COMMIT;') + 1).join('\n');
};

describe.skipIf(!TEST_DB)('migration 039: excluir conta com registro em trilha', () => {
  let pool: Pool;
  const q = async (sql: string, p: unknown[] = []) => (await pool.query(sql, p)).rows;

  const usuario = async () => { const id = randomUUID(); await q('INSERT INTO users (id) VALUES ($1)', [id]); return id; };
  const excluir = (id: string) => q('DELETE FROM users WHERE id = $1', [id]);
  const naAuditoria = (u: string) => q(`INSERT INTO auditoria (ator_id, acao, alvo_tipo, alvo_id) VALUES ($1,'teste_acao','objeto','x')`, [u]);
  const noLivro = async (u: string) => {
    const [c] = await q(`INSERT INTO colaboradores (slug, codigo_curto, nome) VALUES ('colab-um','ABCD','Colab') RETURNING id`);
    await q(`INSERT INTO colaborador_lancamentos (colaborador_id, tipo, valor_centavos, chave_idempotencia, criado_por) VALUES ($1,'ajuste_admin',100,'chave-1',$2)`, [c.id, u]);
  };
  const naRevisao = (u: string) => q(`INSERT INTO public_signal_evidence (source_url, source_type, reviewed_by, status) VALUES ('https://exemplo.invalid/1','press_rss',$1,'approved')`, [u]);
  const noContato = async (u: string) => {
    const dono = await usuario();
    const [a] = await q('INSERT INTO objects (user_id) VALUES ($1) RETURNING id', [dono]);
    const [m] = await q('INSERT INTO matches (object_id) VALUES ($1) RETURNING id', [a.id]);
    await q(`INSERT INTO signal_contact_attempts (match_id, object_id, contacted_by, channel, status) VALUES ($1,$2,$3,'whatsapp','conectou')`, [m.id, a.id, u]);
  };

  beforeAll(async () => {
    const adm = new Pool({ connectionString: TEST_DB });
    if ((await adm.query(`SELECT 1 FROM pg_database WHERE datname='backfindr_exclusao_test'`)).rows.length === 0) await adm.query('CREATE DATABASE backfindr_exclusao_test');
    await adm.end();
    const url = new URL(TEST_DB as string); url.pathname = '/backfindr_exclusao_test';
    pool = new Pool({ connectionString: url.toString() });
  });
  beforeEach(async () => {
    await q(`DROP SCHEMA public CASCADE; CREATE SCHEMA public;
      CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
      CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id) ON DELETE CASCADE, status text DEFAULT 'lost', created_at timestamp DEFAULT now());
      CREATE TABLE matches (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), object_id uuid REFERENCES objects(id) ON DELETE CASCADE);
      CREATE TABLE boosts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), object_id uuid, user_id uuid, type varchar, status varchar, amount_paid numeric, provider varchar, provider_ref varchar, starts_at timestamp, ends_at timestamp, created_at timestamp DEFAULT now())`);
    await q(MIG('006_public_signals.sql').match(/CREATE TABLE IF NOT EXISTS public_signal_evidence[\s\S]*?\n\);/)![0]);
    for (const m of ['016_signal_contact_attempts.sql', '026_colaboradores.sql', '028_colaboradores_comissao.sql', '029_colaboradores_saque.sql', '030_colaboradores_auditoria.sql']) await q(MIG(m));
  });
  afterAll(async () => { await pool?.end(); });

  it('antes da 039: os quatro casos barram a exclusão', async () => {
    const a = await usuario(); await naAuditoria(a);
    await expect(excluir(a)).rejects.toThrow(/auditoria: a trilha só aceita INSERT/);
    const b = await usuario(); await noLivro(b);
    await expect(excluir(b)).rejects.toThrow(/o livro só aceita INSERT/);
    const c = await usuario(); await naRevisao(c);
    await expect(excluir(c)).rejects.toThrow(/public_signal_evidence_reviewed_by_fkey/);
    const d = await usuario(); await noContato(d);
    await expect(excluir(d)).rejects.toThrow(/signal_contact_attempts_contacted_by_fkey/);
  });

  it('depois da 039: exclui; as trilhas e a tentativa de contato ficam idênticas e a revisão fica sem autor', async () => {
    const u = await usuario(); await naAuditoria(u); await noLivro(u); await naRevisao(u); await noContato(u);
    await q(MIG(M039)); await q(MIG(M039)); // idempotente
    const trilhas = async () => [await q('SELECT * FROM auditoria'), await q('SELECT * FROM colaborador_lancamentos'), await q('SELECT * FROM signal_contact_attempts')];
    const antes = await trilhas();
    await excluir(u);
    expect(await q('SELECT id FROM users WHERE id = $1', [u])).toHaveLength(0);
    expect(await trilhas()).toEqual(antes);
    expect(antes[2][0].contacted_by).toBe(u);
    expect(antes[0][0].ator_id).toBe(u);
    expect(antes[1][0].criado_por).toBe(u);
    expect(await q('SELECT reviewed_by, status FROM public_signal_evidence')).toEqual([{ reviewed_by: null, status: 'approved' }]);
  });

  it('depois da 039: as trilhas continuam recusando UPDATE, DELETE e TRUNCATE', async () => {
    const u = await usuario(); await naAuditoria(u); await noLivro(u);
    await q(MIG(M039));
    for (const t of ['auditoria', 'colaborador_lancamentos']) {
      const coluna = t === 'auditoria' ? 'ator_id' : 'criado_por';
      for (const sql of [`UPDATE ${t} SET ${coluna} = NULL`, `DELETE FROM ${t}`, `TRUNCATE ${t} CASCADE`]) await expect(q(sql)).rejects.toThrow(/só aceita INSERT/);
    }
  });

  it('a reversão escrita no arquivo roda mesmo depois de uma conta excluída, e a 039 pode ser reaplicada', async () => {
    const u = await usuario(); await naAuditoria(u); await noLivro(u); await noContato(u);
    await q(MIG(M039)); await excluir(u);
    await q(reversao());
    const fks = await q(`SELECT conname, confdeltype, convalidated FROM pg_constraint WHERE conname IN ('auditoria_ator_id_fkey','colaborador_lancamentos_criado_por_fkey','public_signal_evidence_reviewed_by_fkey','signal_contact_attempts_contacted_by_fkey') ORDER BY 1`);
    expect(fks).toEqual([
      { conname: 'auditoria_ator_id_fkey', confdeltype: 'n', convalidated: false },
      { conname: 'colaborador_lancamentos_criado_por_fkey', confdeltype: 'n', convalidated: false },
      { conname: 'public_signal_evidence_reviewed_by_fkey', confdeltype: 'a', convalidated: true },
      { conname: 'signal_contact_attempts_contacted_by_fkey', confdeltype: 'a', convalidated: false },
    ]);
    await expect(naAuditoria(randomUUID())).rejects.toThrow(/auditoria_ator_id_fkey/); // linhas novas voltam a ser conferidas
    const outro = await usuario(); await naAuditoria(outro);
    await expect(excluir(outro)).rejects.toThrow(/só aceita INSERT/);
    await q(MIG(M039));
    await excluir(outro);
    expect(await q('SELECT count(*)::int AS n FROM auditoria')).toEqual([{ n: 2 }]);
  });
});
