// Saque de quem saiu ou foi encerrado sem fraude: saldo já liberado, mesmo abaixo de R$ 50 (decisão de 07/12/2026). O saque continua desligado em produção. Postgres real.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool, type PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { saqueAtivo, solicitarSaque, salvarDadosPagamento } from '@/lib/colaboradores/saque';
import { painelDoColaborador } from '@/lib/colaboradores/painel';
import { validarDadosPagamento } from '@/lib/colaboradores/pagamento';

const TEST_DB = process.env.TEST_DATABASE_URL;
const ENV = { COLABORADORES_ATIVO: '1', COLABORADORES_INSCRICAO: '1', COLABORADORES_SALDO: '1', COLABORADORES_SAQUE: '1', PIX_CHAVE_CIFRAGEM: Buffer.alloc(32, 7).toString('base64') };

describe('saque desligado por padrão', () => {
  it('sem a chave do saque, nada muda para quem saiu', () => { expect(saqueAtivo({ ...ENV, COLABORADORES_SAQUE: undefined })).toBe(false); expect(saqueAtivo({})).toBe(false); });
});

describe.skipIf(!TEST_DB)('saque na saída (Postgres real)', () => {
  let pool: Pool; let n = 0;
  const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows;
  const consulta = (t: string, p?: unknown[]) => pool.query(t, p);
  const tx = async <T,>(f: (c: PoolClient) => Promise<T>) => { const c = await pool.connect(); try { return await f(c); } finally { c.release(); } };
  const colab = async (estado: string, centavos: number, opcoes: { verificado?: boolean; liberadaEm?: string } = {}) => {
    n += 1; const u = randomUUID(); await q('INSERT INTO users (id) VALUES ($1)', [u]);
    const id = (await q("INSERT INTO colaboradores (user_id, slug, codigo_curto, nome, estado, verificado_em) VALUES ($1,$2,$3,'Grupo',$4,$5) RETURNING id", [u, `sq-${n}-x`, `SS2${'ABCDEFGHJKLMN'[n]}`, estado, opcoes.verificado === false ? null : '2026-01-01']))[0].id as string;
    const v = validarDadosPagamento({ tipo_chave: 'cpf', chave: '52998224725', titular_nome: 'Maria da Silva', documento: '52998224725' }); if (!v.ok) throw new Error('x');
    await salvarDadosPagamento(consulta, id, v.dados, ENV);
    await q("INSERT INTO colaborador_lancamentos (colaborador_id, tipo, valor_centavos, chave_idempotencia, disponivel_em) VALUES ($1,'comissao',$2,$3,$4)", [id, centavos, `t:${n}`, opcoes.liberadaEm ?? '2026-01-15']);
    return { u, id };
  };
  const pedir = (u: string) => tx((c) => solicitarSaque(c, u, new Date('2026-12-21T12:00:00Z')));
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await q('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, boosts, colaboradores, users CASCADE');
    await q('CREATE TABLE users (id uuid PRIMARY KEY, email text, created_at timestamptz DEFAULT now()); CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, title text, status text, qr_code text, category text, type text, is_public boolean, is_legacy boolean, created_at timestamptz DEFAULT now())');
    await q('CREATE TABLE boosts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), object_id uuid, user_id uuid, type varchar, status varchar, provider varchar, provider_ref varchar, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '028_colaboradores_comissao.sql', '029_colaboradores_saque.sql', '030_colaboradores_auditoria.sql', '037_colaboradores_estados_fila.sql']) await q(readFileSync(path.join(__dirname, '../src/db/migrations', m), 'utf8'));
  });
  afterAll(async () => { await pool.end(); });

  it('quem saiu ou foi encerrado saca R$ 2,47; o painel não mostra mínimo', async () => {
    for (const estado of ['saiu', 'encerrado']) {
      const c = await colab(estado, 247);
      expect((await painelDoColaborador(consulta, c.id, ENV)).saque).toMatchObject({ minimoCentavos: 1, semMinimo: true });
      expect(await pedir(c.u)).toMatchObject({ ok: true, saque: { valorCentavos: 247 } });
    }
  });
  it('ativo continua precisando do mínimo', async () => {
    const c = await colab('ativo', 247);
    expect((await painelDoColaborador(consulta, c.id, ENV)).saque).toMatchObject({ minimoCentavos: 5000, semMinimo: false });
    expect(await pedir(c.u)).toMatchObject({ ok: false, erro: 'SALDO_INSUFICIENTE', minimoCentavos: 5000 });
  });
  it('o que ainda está no prazo de liberação não entra; canal não verificado não saca', async () => {
    expect(await pedir((await colab('saiu', 247, { liberadaEm: '2027-01-01' })).u)).toMatchObject({ ok: false, erro: 'SALDO_INSUFICIENTE' });
    expect(await pedir((await colab('saiu', 247, { verificado: false })).u)).toEqual({ ok: false, erro: 'NAO_VERIFICADO' });
  });
  it('suspenso, excluído e na fila não sacam', async () => {
    for (const estado of ['suspenso', 'excluido', 'fila']) expect(await pedir((await colab(estado, 9000)).u)).toEqual({ ok: false, erro: 'NAO_ENCONTRADO' });
  });
});
