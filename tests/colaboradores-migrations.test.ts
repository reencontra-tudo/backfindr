// Ensaio das migrations 036/037 sobre o esquema de produção de 20/12/2026 (026 a 031): não muda linha existente, roda duas vezes, e o «COMO DESFAZER» escrito em cada arquivo funciona. Postgres real.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { listaDeColaboradores } from '@/lib/colaboradores/admin';
import { chamarFila, vagasOcupadas } from '@/lib/colaboradores/vagas';
import { saldoDoColaborador } from '@/lib/colaboradores/comissao';
import { carregarColaborador } from '@/lib/colaboradores/pagina';

const TEST_DB = process.env.TEST_DATABASE_URL;
const arq = (f: string) => path.join(__dirname, '../src/db/migrations', f);
const NOVAS = ['036_colaboradores_elegibilidade.sql', '037_colaboradores_estados_fila.sql'].filter((f) => existsSync(arq(f)));
const tem036 = NOVAS.some((f) => f.startsWith('036'));
const desfazer = (f: string) => readFileSync(arq(f), 'utf8').split('-- DESFAZER:INICIO\n')[1].split('-- DESFAZER:FIM')[0].replace(/^-- ?/gm, '');

describe.skipIf(!TEST_DB)('migrations 036/037 sobre o esquema de produção (Postgres real)', () => {
  let pool: Pool;
  const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows;
  const aplicar = async () => { for (const f of NOVAS) await pool.query(readFileSync(arq(f), 'utf8')); };
  const retrato = async () => JSON.stringify([
    await q("SELECT to_jsonb(c) - 'fila_desde' - 'teste' AS r FROM colaboradores c ORDER BY slug"),
    await q('SELECT to_jsonb(l) AS r FROM colaborador_lancamentos l ORDER BY chave_idempotencia'),
    await q('SELECT to_jsonb(o) AS r FROM objects o ORDER BY id'),
  ]);
  const regras = () => q("SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid = 'colaboradores'::regclass AND contype = 'c' ORDER BY conname");
  let antes: string; let regrasAntes: Array<{ conname: string; def: string }>;

  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await q('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, boosts, colaboradores, users CASCADE');
    await q('CREATE TABLE users (id uuid PRIMARY KEY, email text, created_at timestamptz DEFAULT now())');
    await q("CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, title text, status text DEFAULT 'lost', created_at timestamp DEFAULT now())");
    await q('CREATE TABLE boosts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), object_id uuid, user_id uuid, type varchar, status varchar, provider varchar, provider_ref varchar, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '028_colaboradores_comissao.sql', '029_colaboradores_saque.sql', '030_colaboradores_auditoria.sql', '031_colaboradores_antifraude_visitas.sql']) await q(readFileSync(arq(m), 'utf8'));
    // mesmo formato dos 2 colaboradores existentes: a página própria (sem conta) e uma conta de teste verificada, com uma comissão
    const u = randomUUID(); await q('INSERT INTO users (id) VALUES ($1)', [u]);
    await q("INSERT INTO colaboradores (slug, codigo_curto, nome, interno) VALUES ('backfindr', 'BF22', 'Backfindr', TRUE)");
    const c = (await q("INSERT INTO colaboradores (user_id, slug, codigo_curto, nome, verificado_em) VALUES ($1, 'teste-exemplo', 'TS23', 'Conta de teste', now()) RETURNING id", [u]))[0].id;
    await q("INSERT INTO objects (user_id, title, colaborador_id, colaborador_codigo) VALUES ($1, '[TESTE]', $2, '@teste-exemplo')", [u, c]);
    await q("INSERT INTO colaborador_lancamentos (colaborador_id, tipo, valor_centavos, chave_idempotencia) VALUES ($1, 'comissao', 247, 'ensaio-1')", [c]);
    antes = await retrato(); regrasAntes = await regras() as typeof regrasAntes;
  });
  afterAll(async () => { await pool.end(); });

  it('antes: só uma regra cita «estado», com os 4 estados de produção', () => {
    const e = regrasAntes.filter((r) => /\bestado\b/.test(r.def)); expect(e.map((r) => r.conname)).toEqual(['colaboradores_estado_check']);
    for (const v of ['ativo', 'suspenso', 'excluido', 'saiu']) expect(e[0].def).toContain(v);
  });
  it('aplicar duas vezes: nenhuma linha existente muda e as outras regras ficam iguais', async () => {
    await aplicar(); await aplicar();
    expect(await retrato()).toBe(antes);
    expect(await q('SELECT teste, fila_desde FROM colaboradores')).toEqual([{ teste: false, fila_desde: null }, { teste: false, fila_desde: null }]);
    const depois = await regras() as typeof regrasAntes;
    expect(depois.filter((r) => r.conname !== 'colaboradores_estado_check')).toEqual(regrasAntes.filter((r) => r.conname !== 'colaboradores_estado_check'));
    expect(depois.find((r) => r.conname === 'colaboradores_estado_check')!.def).toContain('encerrado');
    if (tem036) expect((await q('SELECT count(*)::int n FROM colaborador_elegibilidade'))[0].n).toBe(0);
  });
  it('o código de HOJE continua gravando depois das migrations (por isso dá para aplicá-las antes de publicar)', async () => {
    await q('BEGIN'); await pool.query("INSERT INTO colaboradores (slug, codigo_curto, nome) VALUES ('codigo-antigo', 'AB34', 'Antigo')"); await q('ROLLBACK');
  });
  it('com o código novo, os 2 colaboradores existentes continuam iguais: lista, vagas, saldo, página, @nome e código', async () => {
    const consulta = (t: string, p?: unknown[]) => pool.query(t, p);
    const lista = await listaDeColaboradores(consulta, '2026-12');
    expect(lista.map((c) => [c.slug, c.estado, c.interno, c.teste]).sort()).toEqual([['backfindr', 'ativo', true, false], ['teste-exemplo', 'ativo', false, false]]);
    const c = await pool.connect();
    try { expect(await vagasOcupadas(c)).toBe(1); expect(await chamarFila(c, randomUUID())).toEqual([]); } finally { c.release(); }
    const id = lista.find((x) => x.slug === 'teste-exemplo')!.id as string;
    expect((await saldoDoColaborador(consulta, id, new Date('2027-01-01'), false)).totalCentavos).toBe(247);
    for (const slug of ['backfindr', 'teste-exemplo']) expect((await carregarColaborador(consulta, slug)).tipo).toBe('pagina');
    expect(await q('SELECT slug, codigo_curto FROM colaboradores ORDER BY slug')).toEqual([{ slug: 'backfindr', codigo_curto: 'BF22' }, { slug: 'teste-exemplo', codigo_curto: 'TS23' }]);
    expect(await retrato()).toBe(antes);
  });
  it('desfazer a 037 é recusado enquanto houver alguém na fila ou encerrado, e não muda nada', async () => {
    const id = (await q("INSERT INTO colaboradores (slug, codigo_curto, nome, estado, fila_desde) VALUES ('na-fila', 'FF45', 'Fila', 'fila', now()) RETURNING id"))[0].id;
    await expect(pool.query(desfazer('037_colaboradores_estados_fila.sql'))).rejects.toThrow(/decida o destino/);
    expect((await q('SELECT estado, teste FROM colaboradores WHERE id = $1', [id]))[0]).toEqual({ estado: 'fila', teste: false });
    await q("UPDATE colaboradores SET estado = 'saiu', fila_desde = NULL WHERE id = $1", [id]);
  });
  it('desfazer as duas volta ao esquema anterior, sem tocar nas linhas; e dá para reaplicar', async () => {
    const semNovo = async () => JSON.stringify((JSON.parse(await retrato()) as Array<Array<{ r: { slug?: string } }>>).map((t) => t.filter((x) => x.r.slug !== 'na-fila')));
    for (const f of [...NOVAS].reverse()) await pool.query(desfazer(f));
    expect(await semNovo()).toBe(antes); expect(await regras()).toEqual(regrasAntes);
    expect(await q("SELECT column_name FROM information_schema.columns WHERE table_name = 'colaboradores' AND column_name IN ('fila_desde','teste')")).toEqual([]);
    expect((await q("SELECT to_regclass('colaborador_elegibilidade') AS t"))[0].t).toBeNull();
    await aplicar(); expect(await semNovo()).toBe(antes);
  });
});
