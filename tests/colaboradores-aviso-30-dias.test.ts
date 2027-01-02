// Mudança de regra com aviso de 30 dias, só para frente (decisões de 07 e 20/12/2026). Postgres real (pulado sem TEST_DATABASE_URL).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool, type PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { definirRegra, regrasVigentes, AVISO_DIAS } from '@/lib/colaboradores/admin';
import { mudancasAgendadas } from '@/lib/colaboradores/painel';
import { configVigente } from '@/lib/colaboradores/comissao';

const TEST_DB = process.env.TEST_DATABASE_URL;
const DIA = 86_400_000;

describe.skipIf(!TEST_DB)('aviso de 30 dias (Postgres real)', () => {
  let pool: Pool; let admin: string;
  const tx = async <T,>(f: (c: PoolClient) => Promise<T>) => { const c = await pool.connect(); try { return await f(c); } finally { c.release(); } };
  const consulta = (t: string, p?: unknown[]) => pool.query(t, p);
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await pool.query('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, boosts, colaboradores, users CASCADE');
    await pool.query('CREATE TABLE users (id uuid PRIMARY KEY, email text, role text, created_at timestamptz DEFAULT now()); CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, created_at timestamptz DEFAULT now()); CREATE TABLE boosts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, object_id uuid, provider text, provider_ref text, status text, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '028_colaboradores_comissao.sql', '030_colaboradores_auditoria.sql'])
      await pool.query(readFileSync(path.join(__dirname, '../src/db/migrations', m), 'utf8'));
    admin = randomUUID(); await pool.query('INSERT INTO users (id) VALUES ($1)', [admin]);
  });
  afterAll(async () => { await pool.end(); });

  const definir = (chave: string, valor: string, quando: string | undefined, agora = new Date()) => tx((c) => definirRegra(c, chave, valor, quando, 'motivo válido', admin, agora));
  const vigente = async (chave: string) => (await regrasVigentes(consulta)).vigentes.find((x) => x.chave === chave)?.valor;

  it('sem data: agenda para daqui a 30 dias; o valor de hoje não muda; fica auditado', async () => {
    const agora = new Date(); const antes = await vigente('comissao_percentual');
    const r = await definir('comissao_percentual', '20', undefined, agora);
    expect(AVISO_DIAS).toBe(30); expect(r).toEqual({ ok: true, vigenteDesde: new Date(agora.getTime() + 30 * DIA).toISOString() });
    expect(await vigente('comissao_percentual')).toBe(antes);
    expect((await pool.query("SELECT count(*)::int n FROM auditoria WHERE acao = 'regra_alterada' AND alvo_id = 'comissao_percentual'")).rows[0].n).toBe(1);
  });
  it('recusa mudança imediata, no passado ou com menos de 30 dias, em qualquer regra', async () => {
    const agora = new Date();
    for (const d of [agora, new Date(agora.getTime() - DIA), new Date(agora.getTime() + 29 * DIA)]) {
      const r = await definir('saque_minimo_centavos', '6000', d.toISOString(), agora);
      expect(r.ok).toBe(false); if (!r.ok) expect(r.erro).toContain('30 dias');
    }
    expect((await definir('saque_minimo_centavos', '6000', new Date(agora.getTime() + 31 * DIA).toISOString(), agora)).ok).toBe(true);
  });
  it('borda de data (UTC e São Paulo): o dia sugerido é aceito, o anterior não; no instante exato vale', async () => {
    const agora = new Date('2027-03-01T02:00:00Z');                     // 28/02 às 23h em São Paulo
    const minimo = new Date(agora.getTime() + 30 * DIA);                // 31/03 02:00 UTC = 30/03 às 23h em São Paulo
    const cedo = await definir('prazo_saque_dias_uteis', '8', '2027-03-30', agora);
    expect(cedo.ok).toBe(false); if (!cedo.ok) expect(cedo.erro).toContain('31/03/2027');
    expect((await definir('prazo_saque_dias_uteis', '8', new Date(minimo.getTime() - 61_000).toISOString(), agora)).ok).toBe(false);
    expect(await definir('prazo_saque_dias_uteis', '8', '2027-03-31', agora)).toEqual({ ok: true, vigenteDesde: '2027-03-31T03:00:00.000Z' });
    expect((await definir('prazo_saque_dias_uteis', '9', '2027-03-30T23:00:00-03:00', agora)).ok).toBe(true);   // exatamente 30 dias
  });
  it('a comissão usa a regra antiga até o instante da vigência', async () => {
    const agora = new Date(); const r = await definir('prazo_liberacao_dias', '21', undefined, agora); if (!r.ok) throw new Error(r.erro);
    const vig = new Date(r.vigenteDesde);
    expect((await configVigente(consulta, new Date(vig.getTime() - 1000))).prazoLiberacaoDias).toBe(14);
    expect((await configVigente(consulta, vig)).prazoLiberacaoDias).toBe(21);
  });
  it('o painel recebe as mudanças agendadas, sem motivo nem autor', async () => {
    const l = await mudancasAgendadas(consulta);
    expect(l.map((x) => x.chave).sort()).toEqual(['comissao_percentual', 'prazo_liberacao_dias', 'prazo_saque_dias_uteis', 'prazo_saque_dias_uteis', 'saque_minimo_centavos']);
    for (const x of l) expect(Object.keys(x).sort()).toEqual(['chave', 'valor', 'vigenteDesde']);
  });
});
