// Reativar colaborador encerrado sem fraude (ação do admin): respeita o limite e a fila, mantém o saldo e fica auditado. Postgres real.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool, type PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { mudarEstado } from '@/lib/colaboradores/admin';

const TEST_DB = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DB)('reativar encerrado (Postgres real)', () => {
  let pool: Pool; let admin: string; let n = 0;
  const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows;
  const tx = async <T,>(f: (c: PoolClient) => Promise<T>) => { const c = await pool.connect(); try { return await f(c); } finally { c.release(); } };
  const colab = async (estado: string) => { n += 1; return (await q("INSERT INTO colaboradores (slug, codigo_curto, nome, estado, fila_desde) VALUES ($1,$2,'Grupo',$3, CASE WHEN $3='fila' THEN now() END) RETURNING id", [`re-${n}-x`, `RR2${'ABCDEFGHJKLMNPQRSTUVWXYZ'[n]}`, estado]))[0].id as string; };
  const de = async (id: string) => (await q('SELECT estado, fila_desde FROM colaboradores WHERE id=$1', [id]))[0];
  const reativar = (id: string) => tx((c) => mudarEstado(c, id, 'reativar', admin, null));
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await q('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, boosts, colaboradores, users CASCADE');
    await q('CREATE TABLE users (id uuid PRIMARY KEY, email text, created_at timestamptz DEFAULT now()); CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '030_colaboradores_auditoria.sql', '037_colaboradores_estados_fila.sql']) await q(readFileSync(path.join(__dirname, '../src/db/migrations', m), 'utf8'));
    admin = randomUUID(); await q('INSERT INTO users (id) VALUES ($1)', [admin]);
  });
  afterAll(async () => { await pool.end(); });

  it('com vaga e sem fila: volta a ativo, auditado', async () => {
    const id = await colab('encerrado');
    expect(await reativar(id)).toEqual({ ok: true, estado: 'ativo' });
    expect((await de(id)).estado).toBe('ativo');
    expect(await q("SELECT ator_id, antes, depois FROM auditoria WHERE alvo_id = $1", [id])).toEqual([{ ator_id: admin, antes: { estado: 'encerrado' }, depois: { estado: 'ativo' } }]);
  });
  it('com as vagas cheias: entra no fim da fila, atrás de quem já esperava', async () => {
    for (let i = 0; i < 9; i++) await colab('ativo');
    const antes = await colab('fila'); const id = await colab('encerrado');
    expect(await reativar(id)).toEqual({ ok: true, estado: 'fila' });
    const f = await q("SELECT id FROM colaboradores WHERE estado='fila' ORDER BY fila_desde, criado_em");
    expect(f.map((x) => x.id)).toEqual([antes, id]);
    expect((await q("SELECT count(*)::int n FROM colaboradores WHERE estado='ativo'"))[0].n).toBe(10);
  });
  it('suspenso continua só voltando com vaga; excluído não volta', async () => {
    expect(await reativar(await colab('suspenso'))).toEqual({ ok: false, erro: 'SEM_VAGA' });
    expect(await reativar(await colab('excluido'))).toEqual({ ok: false, erro: 'TRANSICAO_INVALIDA' });
  });
});
