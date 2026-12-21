// Limite de 10 colaboradores ativos e fila por ordem de chegada (decisões de 07 e 20/12/2026). Postgres real (pulado sem TEST_DATABASE_URL).
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Pool, type PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { criarInscricao, minhaColaboracao, sairDoPrograma, reativarPagina, type DadosInscricao } from '@/lib/colaboradores/inscricao';
import { mudarEstado, marcarTeste, listaDeColaboradores, mesAtual } from '@/lib/colaboradores/admin';
import { carregarColaborador } from '@/lib/colaboradores/pagina';
import { LIMITE_ATIVOS } from '@/lib/colaboradores/vagas';

const TEST_DB = process.env.TEST_DATABASE_URL;
process.env.PIX_CHAVE_CIFRAGEM = Buffer.alloc(32, 7).toString('base64'); // chave só de teste (usada quando o tema A entrar)
const MIG = (f: string) => readFileSync(path.join(__dirname, '../src/db/migrations', f), 'utf8');

describe.skipIf(!TEST_DB)('limite e fila (Postgres real)', () => {
  let pool: Pool; let admin: string; let n = 0;
  const q = async (sql: string, p: unknown[] = []) => (await pool.query(sql, p)).rows;
  const tx = async <T,>(f: (c: PoolClient) => Promise<T>) => { const c = await pool.connect(); try { return await f(c); } finally { c.release(); } };
  const usuario = async () => { const id = randomUUID(); await q('INSERT INTO users (id) VALUES ($1)', [id]); return id; };
  const dados = (): DadosInscricao => ({ slug: `v-${++n}-${randomUUID().slice(0, 6)}`, nome: 'Grupo', descricao: null, canalUrl: 'https://x.com/g', imagemUrl: null, ...({ cpf: '52998224725' }) } as DadosInscricao);
  const inscrever = async () => { const u = await usuario(); const d = dados(); const r = await tx((c) => criarInscricao(c, u, d)); if (!r.ok) throw new Error('x'); return { u, id: r.colaborador.id, estado: r.colaborador.estado, slug: d.slug }; };
  const estado = async (id: string) => (await q('SELECT estado FROM colaboradores WHERE id = $1', [id]))[0].estado;
  const ativosQueContam = async () => (await q("SELECT count(*)::int n FROM colaboradores WHERE estado = 'ativo' AND NOT interno AND NOT teste"))[0].n;
  const encher = async () => { const l = []; for (let i = 0; i < LIMITE_ATIVOS; i++) l.push(await inscrever()); return l; };

  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await q('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, boosts, colaboradores, users CASCADE');
    await q('CREATE TABLE users (id uuid PRIMARY KEY, email text, role text, created_at timestamptz DEFAULT now())');
    await q('CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, created_at timestamptz DEFAULT now())');
    await q('CREATE TABLE boosts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, object_id uuid, provider text, provider_ref text, status text, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '028_colaboradores_comissao.sql', '029_colaboradores_saque.sql', '030_colaboradores_auditoria.sql', '037_colaboradores_estados_fila.sql']) await q(MIG(m));
    if (existsSync(path.join(__dirname, '../src/db/migrations/036_colaboradores_elegibilidade.sql'))) await q(MIG('036_colaboradores_elegibilidade.sql')); // quando o tema A entrar, a inscrição grava nessa tabela
    await q(MIG('037_colaboradores_estados_fila.sql')); // idempotente
  });
  beforeEach(async () => { await q("UPDATE colaboradores SET estado = 'saiu', teste = TRUE, fila_desde = NULL"); admin = await usuario(); }); // nada é apagado: os de antes deixam de contar
  afterAll(async () => { await pool.end(); });

  it('o 11º entra na fila (página no ar não), com posição por ordem de chegada', async () => {
    await encher(); const a = await inscrever(); const b = await inscrever();
    expect([a.estado, b.estado]).toEqual(['fila', 'fila']); expect(await ativosQueContam()).toBe(10);
    expect((await minhaColaboracao(pool.query.bind(pool), a.u))!.posicaoFila).toBe(1);
    expect((await minhaColaboracao(pool.query.bind(pool), b.u))!.posicaoFila).toBe(2);
    expect((await carregarColaborador(pool.query.bind(pool), a.slug)).tipo).toBe('redirecionar');
  });
  it('a página própria e as contas de teste não ocupam vaga (sem depender do prefixo do @nome)', async () => {
    await q("INSERT INTO colaboradores (user_id, slug, codigo_curto, nome, interno) VALUES ($1, 'propria', 'ZZ22', 'Propria', TRUE)", [await usuario()]); // única página própria do arquivo
    const l = await encher(); expect(l.every((c) => c.estado === 'ativo')).toBe(true);
    const fila = await inscrever(); expect(fila.estado).toBe('fila');
    expect(await tx((c) => marcarTeste(c, l[0].id, true, admin))).toEqual({ ok: true, teste: true });
    expect(await estado(fila.id)).toBe('ativo'); expect(await ativosQueContam()).toBe(10);
    expect(await tx((c) => marcarTeste(c, l[0].id, false, admin))).toEqual({ ok: false, erro: 'SEM_VAGA' });
  });
  it('vaga aberta (saída, suspensão ou exclusão) chama o primeiro da fila, com auditoria', async () => {
    const chamados = async () => (await q("SELECT count(*)::int n FROM auditoria WHERE acao = 'colaborador_chamado_da_fila'"))[0].n as number;
    const antes = await chamados();
    const l = await encher(); const a = await inscrever(); const b = await inscrever(); const c3 = await inscrever();
    expect(await tx((c) => sairDoPrograma(c, l[0].u))).toBe(true); expect(await estado(a.id)).toBe('ativo'); expect(await estado(b.id)).toBe('fila');
    await tx((c) => mudarEstado(c, l[1].id, 'suspender', admin, 'análise')); expect(await estado(b.id)).toBe('ativo');
    await tx((c) => mudarEstado(c, l[2].id, 'excluir', admin, 'motivo')); expect(await estado(c3.id)).toBe('ativo');
    expect(await ativosQueContam()).toBe(10);
    expect(await chamados() - antes).toBe(3);
  });
  it('quem sai e volta entra no FIM da fila', async () => {
    const l = await encher(); const a = await inscrever(); const b = await inscrever();
    await tx((c) => sairDoPrograma(c, l[0].u));                       // a entra
    expect(await tx((c) => reativarPagina(c, l[0].u))).toBe('fila');  // volta atrás de b
    expect((await minhaColaboracao(pool.query.bind(pool), b.u))!.posicaoFila).toBe(1);
    expect((await minhaColaboracao(pool.query.bind(pool), l[0].u))!.posicaoFila).toBe(2);
    expect(await estado(a.id)).toBe('ativo');
  });
  it('sair da fila não mexe em quem está ativo; suspenso só reativa com vaga', async () => {
    const l = await encher(); await tx((c) => mudarEstado(c, l[0].id, 'suspender', admin, 'análise'));
    expect(await ativosQueContam()).toBe(9); const novo = await inscrever(); expect(novo.estado).toBe('ativo');
    expect(await tx((c) => mudarEstado(c, l[0].id, 'reativar', admin, null))).toEqual({ ok: false, erro: 'SEM_VAGA' });
    expect(await estado(l[0].id)).toBe('suspenso');
    const f = await inscrever(); expect(await tx((c) => sairDoPrograma(c, f.u))).toBe(true); expect(await ativosQueContam()).toBe(10);
    await tx((c) => sairDoPrograma(c, novo.u));
    expect(await tx((c) => mudarEstado(c, l[0].id, 'reativar', admin, null))).toEqual({ ok: true, estado: 'ativo' });
  });
  it('corrida pela última vaga: só um entra', async () => {
    for (let i = 0; i < LIMITE_ATIVOS - 1; i++) await inscrever();
    const r = await Promise.all([inscrever(), inscrever(), inscrever()]);
    expect(r.filter((x) => x.estado === 'ativo')).toHaveLength(1); expect(await ativosQueContam()).toBe(10);
  });
  it('a lista do admin traz o marcador de teste e a fila', async () => {
    const a = await inscrever(); const linhas = await listaDeColaboradores(pool.query.bind(pool), mesAtual());
    expect(linhas.find((x) => x.id === a.id)).toMatchObject({ teste: false, fila_desde: null });
  });
});
