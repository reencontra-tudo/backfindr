// Inscrição do colaborador (decisão de 20/12/2026): CPF válido + declaração de conta no Brasil; só pessoa física; CPF cifrado e fora de log, resposta e auditoria.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { validarInscricao, criarInscricao } from '@/lib/colaboradores/inscricao';
import { decifrar, MSG_SO_PESSOA_FISICA } from '@/lib/colaboradores/pagamento';
import { POLITICA_VERSAO } from '@/content/politicaColaboradores';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
vi.mock('@/lib/jwt', () => ({ extractTokenFromHeader: (h: string | null) => (h?.startsWith('Bearer ') ? h.slice(7) : null), verifyToken: (t: string) => ({ sub: t }) }));
const CHAVE = Buffer.alloc(32, 7).toString('base64');
const CPF = '52998224725';
const OK = { slug: 'grupo-eleg', nome: 'Grupo', canal_url: 'https://www.facebook.com/g', cpf: '529.982.247-25', conta_brasil: true, aceite: true, politica_versao: POLITICA_VERSAO };
const erros = (o: Record<string, unknown>) => { const v = validarInscricao({ ...OK, ...o }); return v.ok ? {} : v.erros; };

describe('CPF e conta no Brasil (sem banco)', () => {
  it('aceita CPF válido com conta declarada no Brasil e guarda só os dígitos', () => {
    const v = validarInscricao(OK); expect(v.ok).toBe(true); if (v.ok) expect(v.dados.cpf).toBe(CPF);
  });
  it('recusa CPF ausente, curto, repetido ou com dígito errado', () => {
    for (const cpf of [undefined, '', '123', '111.111.111-11', '529.982.247-24', 52998224725]) expect(erros({ cpf }).cpf, String(cpf)).toBeTruthy();
  });
  it('recusa CNPJ com a mensagem de só pessoa física', () => { expect(erros({ cpf: '11.222.333/0001-81' }).cpf).toBe(MSG_SO_PESSOA_FISICA); });
  it('exige a declaração de conta no Brasil, explícita; não pede residência', () => {
    for (const conta_brasil of [undefined, false, 'true', 1]) expect(erros({ conta_brasil }).conta_brasil).toBeTruthy();
    expect(validarInscricao(OK).ok).toBe(true); // nenhum campo de residência
  });
  it('a mensagem de erro nunca repete o CPF digitado', () => { expect(JSON.stringify(erros({ cpf: '529.982.247-24' }))).not.toContain('529'); });
});

describe.skipIf(!TEST_DB)('CPF gravado cifrado (Postgres real)', () => {
  let pool: Pool;
  const logs: string[] = [];
  const usuario = async () => { const id = randomUUID(); await pool.query('INSERT INTO users (id) VALUES ($1)', [id]); return id; };
  const tx = async <T,>(f: (c: import('pg').PoolClient) => Promise<T>) => { const c = await pool.connect(); try { return await f(c); } finally { c.release(); } };
  beforeAll(async () => {
    vi.spyOn(console, 'error').mockImplementation((...a) => { logs.push(a.join(' ')); });
    pool = new Pool({ connectionString: TEST_DB });
    await pool.query('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, colaboradores, users CASCADE');
    await pool.query('CREATE TABLE users (id uuid PRIMARY KEY, email text, created_at timestamptz DEFAULT now()); CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '030_colaboradores_auditoria.sql', '036_colaboradores_elegibilidade.sql', '037_colaboradores_estados_fila.sql'].filter((f) => existsSync(path.join(__dirname, '../src/db/migrations', f))))
      await pool.query(readFileSync(path.join(__dirname, '../src/db/migrations', m), 'utf8'));
    await pool.query(readFileSync(path.join(__dirname, '../src/db/migrations/036_colaboradores_elegibilidade.sql'), 'utf8')); // idempotente
  });
  afterAll(async () => { delete process.env.PIX_CHAVE_CIFRAGEM; delete process.env.COLABORADORES_ATIVO; delete process.env.COLABORADORES_INSCRICAO; await pool.end(); });

  it('grava o CPF cifrado, com a declaração, a versão e a data; a auditoria não o contém', async () => {
    process.env.PIX_CHAVE_CIFRAGEM = CHAVE;
    const v = validarInscricao(OK); if (!v.ok) throw new Error('x');
    const u = await usuario(); const r = await tx((c) => criarInscricao(c, u, v.dados)); expect(r.ok).toBe(true);
    const l = (await pool.query('SELECT * FROM colaborador_elegibilidade')).rows[0];
    expect(l.cpf_cifrado).not.toContain(CPF); expect(decifrar(l.cpf_cifrado)).toBe(CPF);
    expect(l.conta_no_brasil).toBe(true); expect(l.politica_versao).toBe(POLITICA_VERSAO); expect(l.declarado_em).toBeInstanceOf(Date);
    for (const t of ['auditoria', 'colaboradores', 'colaborador_verificacoes']) expect(JSON.stringify((await pool.query(`SELECT * FROM ${t}`)).rows)).not.toContain(CPF);
    expect(JSON.stringify(r)).not.toContain(CPF);
  });
  it('sem a chave de cifragem: a rota responde 503, não grava nada e não registra o CPF no log', async () => {
    delete process.env.PIX_CHAVE_CIFRAGEM; process.env.COLABORADORES_ATIVO = '1'; process.env.COLABORADORES_INSCRICAO = '1';
    const { POST } = await import('@/app/api/v1/colaboradores/inscricao/route');
    const antes = (await pool.query('SELECT count(*)::int n FROM colaboradores')).rows[0].n;
    const u = await usuario();
    const res = await POST(new NextRequest('http://x/api', { method: 'POST', headers: { authorization: `Bearer ${u}` }, body: JSON.stringify({ ...OK, slug: 'sem-chave' }) }));
    expect(res.status).toBe(503); expect(await res.text()).not.toContain(CPF);
    expect((await pool.query('SELECT count(*)::int n FROM colaboradores')).rows[0].n).toBe(antes);
    expect(logs.join(' ')).not.toContain(CPF);
    await expect(tx((c) => criarInscricao(c, u, { slug: 'sem-chave2', nome: 'G', descricao: null, canalUrl: 'https://x.com/g', imagemUrl: null, cpf: CPF }))).rejects.toBeTruthy();
  });

  it('o CPF não volta em nenhuma resposta, nem em erro depois de cifrado, nem vai para o log', async () => {
    process.env.PIX_CHAVE_CIFRAGEM = CHAVE; process.env.COLABORADORES_ATIVO = '1'; process.env.COLABORADORES_INSCRICAO = '1';
    const vistos: string[] = [];
    const espioes = (['log', 'warn', 'info'] as const).map((m) => vi.spyOn(console, m).mockImplementation((...a) => { logs.push(a.join(' ')); }));
    const { POST } = await import('@/app/api/v1/colaboradores/inscricao/route');
    const req = (u: string, corpo?: unknown) => new NextRequest('http://x/api', { method: corpo ? 'POST' : 'GET', headers: { authorization: `Bearer ${u}` }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
    const u = await usuario(); const ok = await POST(req(u, { ...OK, slug: 'resposta-ok' })); expect(ok.status).toBe(201); vistos.push(await ok.text());
    const { GET: minha } = await import('@/app/api/v1/colaboradores/minha/route');
    vistos.push(await (await minha(req(u))).text());
    // falha na gravação da elegibilidade (depois de cifrar): 500 genérico e nada fica gravado
    await pool.query("ALTER TABLE colaborador_elegibilidade ADD CONSTRAINT falha_de_teste CHECK (false) NOT VALID");
    const antes = (await pool.query('SELECT count(*)::int n FROM colaboradores')).rows[0].n;
    const u2 = await usuario(); const erro = await POST(req(u2, { ...OK, slug: 'resposta-erro' })); expect(erro.status).toBe(500); vistos.push(await erro.text());
    expect((await pool.query('SELECT count(*)::int n FROM colaboradores')).rows[0].n).toBe(antes);
    await pool.query('ALTER TABLE colaborador_elegibilidade DROP CONSTRAINT falha_de_teste');
    for (const t of [...vistos, logs.join(' ')]) { expect(t).not.toContain(CPF); expect(t).not.toContain('529.982.247-25'); expect(t).not.toMatch(/v1:|cpf_cifrado/); }
    espioes.forEach((e) => e.mockRestore());
  });
  it('nenhum código do servidor lê o CPF de volta: a tabela só aparece na gravação', () => {
    const arquivos = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? arquivos(path.join(d, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [path.join(d, e.name)] : []));
    const citam = arquivos(path.join(__dirname, '../src')).filter((f) => /colaborador_elegibilidade|cpf_cifrado/.test(readFileSync(f, 'utf8'))).map((f) => path.basename(f));
    expect(citam).toEqual(['inscricao.ts']);
    expect(readFileSync(path.join(__dirname, '../src/lib/colaboradores/inscricao.ts'), 'utf8')).not.toMatch(/SELECT[^;`]*cpf_cifrado/i);
  });
});
