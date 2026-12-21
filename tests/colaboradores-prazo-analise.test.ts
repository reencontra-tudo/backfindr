// Comissão retida pelo antifraude: prazo de 14 dias para o admin analisar (decisão de 20/12/2026). Nada é liberado nem cancelado sozinho. Postgres real.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { avaliarCompra, listarSinais, PRAZO_ANALISE_DIAS } from '@/lib/colaboradores/antifraude';

const TEST_DB = process.env.TEST_DATABASE_URL;
const DIA = 86_400_000;

describe.skipIf(!TEST_DB)('prazo de análise (Postgres real)', () => {
  let pool: Pool; let colab: string; let dono: string;
  const consulta = (t: string, p?: unknown[]) => pool.query(t, p);
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await pool.query('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, boosts, colaboradores, users CASCADE');
    await pool.query('CREATE TABLE users (id uuid PRIMARY KEY, email text, role text, created_at timestamptz DEFAULT now()); CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, created_at timestamptz DEFAULT now()); CREATE TABLE boosts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, object_id uuid, provider text, provider_ref text, status text, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '028_colaboradores_comissao.sql', '030_colaboradores_auditoria.sql', '031_colaboradores_antifraude_visitas.sql'])
      await pool.query(readFileSync(path.join(__dirname, '../src/db/migrations', m), 'utf8'));
    dono = randomUUID(); await pool.query("INSERT INTO users (id, email) VALUES ($1, 'mesmo@exemplo.com')", [dono]);
    colab = (await pool.query("INSERT INTO colaboradores (user_id, slug, codigo_curto, nome) VALUES ($1,'prazo-x','PZ22','Grupo Prazo') RETURNING id", [dono])).rows[0].id;
  });
  afterAll(async () => { await pool.end(); });

  it('a retenção grava o prazo (14 dias) e o admin o vê; o sinal continua aberto mesmo vencido', async () => {
    const antes = Date.now();
    expect(await avaliarCompra({ query: consulta }, { colaboradorId: colab, pagamentoRef: 'pg-1', compradorId: dono })).toContain('pagador_igual_colaborador');
    const [s] = await listarSinais(consulta);
    const prazo = new Date(s.analise_ate as string).getTime();
    expect(PRAZO_ANALISE_DIAS).toBe(14);
    expect(prazo).toBeGreaterThanOrEqual(antes + 14 * DIA - 5000); expect(prazo).toBeLessThanOrEqual(Date.now() + 14 * DIA + 5000);
    expect(s.detalhe).not.toHaveProperty('analise_ate');
    await pool.query("UPDATE colaborador_sinais SET detalhe = jsonb_set(detalhe, '{analise_ate}', to_jsonb('2000-01-01T00:00:00Z'::text))");
    const [v] = await listarSinais(consulta); expect(v.estado).toBe('aberto'); expect(new Date(v.analise_ate as string).getUTCFullYear()).toBe(2000);
  });
  it('sinal antigo, sem prazo gravado, conta 14 dias a partir da criação; sinal que só avisa não tem prazo', async () => {
    await pool.query("INSERT INTO colaborador_sinais (colaborador_id, tipo, bloqueia, chave) VALUES ($1,'pagador_repetido',TRUE,'antigo-1'), ($1,'pico_de_ocorrencias',FALSE,'aviso-1')", [colab]);
    const l = await listarSinais(consulta);
    const antigo = l.find((x) => x.tipo === 'pagador_repetido')!; expect(new Date(antigo.analise_ate as string).getTime() - new Date(antigo.criado_em as string).getTime()).toBe(14 * DIA);
    expect(l.find((x) => x.tipo === 'pico_de_ocorrencias')!.analise_ate).toBeNull();
  });
});
