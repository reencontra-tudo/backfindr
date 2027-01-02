// Conjunto (fila + impersonação): quando a ação de um admin em impersonação abre ou usa uma vaga, a chamada da fila também fica registrada como do admin. Postgres real.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool, type PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { sairDoPrograma } from '@/lib/colaboradores/inscricao';

const TEST_DB = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DB)('chamada da fila em impersonação (Postgres real)', () => {
  let pool: Pool;
  const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows;
  const tx = async <T,>(f: (c: PoolClient) => Promise<T>) => { const c = await pool.connect(); try { return await f(c); } finally { c.release(); } };
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await q('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, boosts, colaboradores, users CASCADE');
    await q('CREATE TABLE users (id uuid PRIMARY KEY, email text, created_at timestamptz DEFAULT now()); CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '030_colaboradores_auditoria.sql', '037_colaboradores_estados_fila.sql']) await q(readFileSync(path.join(__dirname, '../src/db/migrations', m), 'utf8'));
  });
  afterAll(async () => { await pool.end(); });

  it('o admin, impersonando, sai da página: quem entra da fila é registrado como ação do admin', async () => {
    const usuario = async () => { const id = randomUUID(); await q('INSERT INTO users (id) VALUES ($1)', [id]); return id; };
    const admin = await usuario(); const dono = await usuario(); const espera = await usuario();
    await q("INSERT INTO colaboradores (user_id, slug, codigo_curto, nome) VALUES ($1,'imp-dono','AA2A','Grupo')", [dono]);
    const id = (await q("INSERT INTO colaboradores (user_id, slug, codigo_curto, nome, estado, fila_desde) VALUES ($1,'imp-fila','AA2B','Grupo','fila',now()) RETURNING id", [espera]))[0].id;
    expect(await tx((c) => sairDoPrograma(c, dono, admin))).toBe(true);
    expect(await q("SELECT ator_id FROM auditoria WHERE acao = 'colaborador_chamado_da_fila' AND alvo_id = $1", [id])).toEqual([{ ator_id: admin }]);
  });
});
