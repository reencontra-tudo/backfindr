// Quem pode o quê nas rotas de estado, teste, saída e reativação: sem login, usuário comum, outro colaborador e admin. Postgres real.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
vi.mock('@/lib/jwt', () => ({ extractTokenFromHeader: (h: string | null) => (h?.startsWith('Bearer ') ? h.slice(7) : null), verifyToken: (t: string) => ({ sub: t }) }));
const mig = (f: string) => path.join(__dirname, '../src/db/migrations', f);

describe.skipIf(!TEST_DB)('autorização das rotas do programa (Postgres real)', () => {
  let pool: Pool; let comum: string; let adm: string;
  const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows;
  const usuario = async (role = 'user') => { const id = randomUUID(); await q("INSERT INTO users (id, email, name, plan, role) VALUES ($1,'u@exemplo.com','U','free',$2)", [id, role]); return id; };
  let n = 0;
  const colaborador = async () => { const u = await usuario(); n += 1; const id = (await q("INSERT INTO colaboradores (user_id, slug, codigo_curto, nome) VALUES ($1,$2,$3,'Grupo') RETURNING id", [u, `auto-${n}-x`, `AA2${"ABCDEFGH"[n - 1]}`]))[0].id as string; return { u, id }; };
  const estadoDe = async (id: string) => (await q('SELECT estado, teste FROM colaboradores WHERE id=$1', [id]))[0];
  const req = (token: string | null, corpo?: unknown) => new NextRequest('http://x/api', { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(corpo ?? {}) });

  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await q('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, boosts, colaboradores, users CASCADE');
    await q('CREATE TABLE users (id uuid PRIMARY KEY, email text, name text, plan text, role text, b2b_partner_id uuid, created_at timestamptz DEFAULT now()); CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, created_at timestamptz DEFAULT now()); CREATE TABLE boosts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), object_id uuid, user_id uuid, type varchar, status varchar, provider varchar, provider_ref varchar, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '028_colaboradores_comissao.sql', '029_colaboradores_saque.sql', '030_colaboradores_auditoria.sql', '037_colaboradores_estados_fila.sql'].filter((f) => existsSync(mig(f)))) await q(readFileSync(mig(m), 'utf8'));
    process.env.COLABORADORES_ATIVO = '1'; process.env.COLABORADORES_INSCRICAO = '1';
    comum = await usuario(); adm = await usuario('admin');
  });
  afterAll(async () => { delete process.env.COLABORADORES_ATIVO; delete process.env.COLABORADORES_INSCRICAO; await pool.end(); const { closePool } = await import('@/lib/db'); await closePool(); });

  it('rotas de admin (estado e teste): 401 sem login, 403 para usuário comum e para colaborador (inclusive sobre a própria página); admin passa', async () => {
    const alvo = await colaborador(); const outro = await colaborador();
    const estado = (await import('@/app/api/v1/admin/colaboradores/[id]/estado/route')).POST;
    const teste = (await import('@/app/api/v1/admin/colaboradores/[id]/teste/route')).POST;
    for (const [token, status] of [[null, 401], [comum, 403], [outro.u, 403], [alvo.u, 403]] as const) {
      expect((await estado(req(token, { acao: 'suspender', motivo: 'motivo de teste' }), { params: { id: alvo.id } })).status).toBe(status);
      expect((await teste(req(token, { teste: true }), { params: { id: alvo.id } })).status).toBe(status);
    }
    expect(await estadoDe(alvo.id)).toEqual({ estado: 'ativo', teste: false });
    expect((await teste(req(adm, { teste: true }), { params: { id: alvo.id } })).status).toBe(200);
    expect((await estado(req(adm, { acao: 'suspender', motivo: 'motivo de teste' }), { params: { id: alvo.id } })).status).toBe(200);
    expect(await estadoDe(alvo.id)).toEqual({ estado: 'suspenso', teste: true });
  });
  it('sair e reativar agem só sobre a própria página, mesmo que o corpo cite outra', async () => {
    const eu = await colaborador(); const outro = await colaborador();
    const sair = (await import('@/app/api/v1/colaboradores/minha/sair/route')).POST;
    const reativar = (await import('@/app/api/v1/colaboradores/minha/reativar/route')).POST;
    expect((await sair(req(null))).status).toBe(401); expect((await sair(req(comum, { id: outro.id }))).status).toBe(409);
    expect((await sair(req(eu.u, { id: outro.id, user_id: outro.u }))).status).toBe(200);
    expect((await estadoDe(outro.id)).estado).toBe('ativo'); expect((await estadoDe(eu.id)).estado).toBe('saiu');
    expect((await reativar(req(outro.u, { id: eu.id }))).status).toBe(409); expect((await estadoDe(eu.id)).estado).toBe('saiu');
  });
});
