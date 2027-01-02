// Impersonação auditada (decisão de 20/12/2026): a rota registra quem impersonou quem; ações no painel do colaborador ficam como do admin. Postgres real.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
const sessao = vi.hoisted(() => ({ superId: '' }));
// Token de teste: «alvo» ou «alvo|admin» (impersonação).
vi.mock('@/lib/jwt', () => ({
  extractTokenFromHeader: (h: string | null) => (h?.startsWith('Bearer ') ? h.slice(7) : null),
  verifyToken: (t: string) => { const [sub, por] = t.split('|'); return { sub, impersonated_by: por }; },
  createImpersonationToken: () => 'token-de-teste',
}));
vi.mock('@/lib/adminGuard', () => ({ requireSuperAdmin: async () => ({ user: { id: sessao.superId, email: 'super@exemplo.com' } }) }));

describe.skipIf(!TEST_DB)('impersonação auditada (Postgres real)', () => {
  let pool: Pool;
  const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows;
  const usuario = async (role = 'user') => { const id = randomUUID(); await q("INSERT INTO users (id, email, name, plan, role) VALUES ($1, 'u@exemplo.com', 'U', 'free', $2)", [id, role]); return id; };
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await q('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, boosts, colaboradores, users CASCADE');
    await q('CREATE TABLE users (id uuid PRIMARY KEY, email text, name text, plan text, role text, created_at timestamptz DEFAULT now()); CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '030_colaboradores_auditoria.sql', '037_colaboradores_estados_fila.sql'].filter((f) => existsSync(path.join(__dirname, '../src/db/migrations', f)))) await q(readFileSync(path.join(__dirname, '../src/db/migrations', m), 'utf8'));
    process.env.COLABORADORES_ATIVO = '1'; process.env.COLABORADORES_INSCRICAO = '1';
    sessao.superId = await usuario('super_admin');
  });
  afterAll(async () => { delete process.env.COLABORADORES_ATIVO; delete process.env.COLABORADORES_INSCRICAO; await pool.end(); });

  it('a rota de impersonação grava quem impersonou e quem; o registro não muda nem some', async () => {
    const alvo = await usuario();
    const { POST } = await import('@/app/api/v1/admin/impersonate/route');
    const res = await POST(new NextRequest('http://x/api', { method: 'POST', body: JSON.stringify({ user_id: alvo }) }));
    expect(res.status).toBe(200);
    expect(await q("SELECT ator_id, alvo_tipo, alvo_id FROM auditoria WHERE acao = 'impersonacao_iniciada'")).toEqual([{ ator_id: sessao.superId, alvo_tipo: 'usuario', alvo_id: alvo }]);
    await expect(q('DELETE FROM auditoria')).rejects.toThrow(/só aceita INSERT/);
  });
  it('sair e reativar em impersonação ficam registrados como do admin, em nome do usuário; sem impersonação, como antes', async () => {
    const alvo = await usuario();
    const id = (await q("INSERT INTO colaboradores (user_id, slug, codigo_curto, nome) VALUES ($1,'imp-x','HH22','Grupo') RETURNING id", [alvo]))[0].id;
    const sair = (await import('@/app/api/v1/colaboradores/minha/sair/route')).POST;
    const reativar = (await import('@/app/api/v1/colaboradores/minha/reativar/route')).POST;
    const req = (token: string) => new NextRequest('http://x/api', { method: 'POST', headers: { authorization: `Bearer ${token}` } });
    expect((await sair(req(`${alvo}|${sessao.superId}`))).status).toBe(200);
    expect((await reativar(req(alvo))).status).toBe(200);
    const l = await q('SELECT acao, ator_id, depois FROM auditoria WHERE alvo_id = $1 ORDER BY criado_em', [id]);
    expect(l[0]).toMatchObject({ acao: 'colaborador_saiu', ator_id: sessao.superId, depois: { em_nome_de: alvo } });
    expect(l[1]).toMatchObject({ acao: 'colaborador_reativou', ator_id: alvo }); expect(l[1].depois).not.toHaveProperty('em_nome_de');
  });
});
