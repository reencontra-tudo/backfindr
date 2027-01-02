// Limite de 10 e fila sob CONCORRÊNCIA REAL: várias conexões ao mesmo tempo no mesmo banco (pulado sem TEST_DATABASE_URL). O que se confere são invariantes, válidas em qualquer ordem de execução.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Pool, type PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { criarInscricao, reativarPagina, sairDoPrograma, type DadosInscricao } from '@/lib/colaboradores/inscricao';
import { marcarTeste, mudarEstado } from '@/lib/colaboradores/admin';

const TEST_DB = process.env.TEST_DATABASE_URL;
const mig = (f: string) => path.join(__dirname, '../src/db/migrations', f);

describe.skipIf(!TEST_DB)('limite e fila com concorrência (Postgres real)', () => {
  let pool: Pool; let admin: string; let n = 0;
  const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p)).rows;
  const tx = async <T,>(f: (c: PoolClient) => Promise<T>) => { const c = await pool.connect(); try { return await f(c); } finally { c.release(); } };
  const usuario = async () => { const id = randomUUID(); await q('INSERT INTO users (id) VALUES ($1)', [id]); return id; };
  const dados = () => { n += 1; return { slug: `conc-${n}-${randomUUID().slice(0, 6)}`, nome: 'Grupo', descricao: null, imagemUrl: null, canalUrl: 'https://exemplo.com/g', cpf: '52998224725' } as unknown as DadosInscricao; };
  const inscrever = async (u: string) => { const d = dados(); const r = await tx((c) => criarInscricao(c, u, d)); if (!r.ok) throw new Error(r.erro); return r.colaborador.id; };
  const ocupadas = async () => (await q("SELECT count(*)::int n FROM colaboradores WHERE estado='ativo' AND NOT interno AND NOT teste"))[0].n as number;
  const fila = async () => q("SELECT id, user_id FROM colaboradores WHERE estado='fila' ORDER BY fila_desde, criado_em");
  const estado = async (id: string) => (await q('SELECT estado FROM colaboradores WHERE id=$1', [id]))[0].estado as string;
  const lotar = async (quantos: number) => { const l: { id: string; u: string }[] = []; for (let i = 0; i < quantos; i++) { const u = await usuario(); l.push({ u, id: await inscrever(u) }); } return l; };

  beforeAll(async () => {
    process.env.PIX_CHAVE_CIFRAGEM = Buffer.alloc(32, 7).toString('base64');
    pool = new Pool({ connectionString: TEST_DB, max: 30 });
  });
  beforeEach(async () => {
    await q('DROP TABLE IF EXISTS colaborador_elegibilidade, colaborador_sinais, colaborador_visitas_dia, auditoria, colaborador_saques, colaborador_dados_pagamento, colaborador_lancamentos, pagamento_eventos, programa_config, colaborador_verificacoes, politica_aceites, objects, boosts, colaboradores, users CASCADE');
    await q('CREATE TABLE users (id uuid PRIMARY KEY, email text, created_at timestamptz DEFAULT now()); CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, created_at timestamptz DEFAULT now())');
    for (const m of ['026_colaboradores.sql', '027_colaboradores_inscricao.sql', '030_colaboradores_auditoria.sql', '036_colaboradores_elegibilidade.sql', '037_colaboradores_estados_fila.sql'].filter((f) => existsSync(mig(f)))) await q(readFileSync(mig(m), 'utf8'));
    admin = await usuario();
  });
  afterAll(async () => { delete process.env.PIX_CHAVE_CIFRAGEM; await pool.end(); });

  it('20 inscrições ao mesmo tempo com 9 ativos: entra só 1, as outras 19 ficam na fila, e a fila anda pela ordem de chegada', async () => {
    await lotar(9);
    const usuarios = await Promise.all(Array.from({ length: 20 }, usuario));
    const ids = await Promise.all(usuarios.map(inscrever));
    expect(await ocupadas()).toBe(10);
    const esperando = await fila(); expect(esperando).toHaveLength(19);
    expect((await q('SELECT count(*)::int n FROM colaboradores WHERE id = ANY($1) AND estado = $2', [ids, 'ativo']))[0].n).toBe(1);
    // abrindo vagas uma a uma, entra sempre o primeiro da fila
    const ativos = await q("SELECT id FROM colaboradores WHERE estado='ativo' LIMIT 3");
    for (let i = 0; i < 3; i++) {
      await tx((c) => mudarEstado(c, ativos[i].id, 'suspender', admin, 'abrir vaga'));
      expect(await estado(esperando[i].id)).toBe('ativo'); expect(await ocupadas()).toBe(10);
    }
    expect((await fila()).map((x) => x.id)).toEqual(esperando.slice(3).map((x) => x.id));
  });

  it('suspenso (pelo admin) e quem saiu competem por 1 vaga, 5 vezes: nunca passa de 10', async () => {
    for (let rodada = 0; rodada < 5; rodada++) {
      await q("UPDATE colaboradores SET teste = TRUE");                 // zera as vagas da rodada anterior
      const base = await lotar(10);
      await tx((c) => mudarEstado(c, base[0].id, 'suspender', admin, 'sai da conta'));
      expect(await tx((c) => sairDoPrograma(c, base[1].u))).toBe(true);
      await lotar(1);                                                    // 9 ocupadas, fila vazia: 1 vaga
      expect(await ocupadas()).toBe(9);
      const [a, s] = await Promise.all([
        tx((c) => mudarEstado(c, base[0].id, 'reativar', admin, null)),
        tx((c) => reativarPagina(c, base[1].u)),
      ]);
      expect(await ocupadas()).toBe(10);
      if (a.ok) expect(s).toBe('fila'); else { expect(a.erro).toBe('SEM_VAGA'); expect(s).toBe('ativo'); }
      await q("UPDATE colaboradores SET estado = 'saiu', fila_desde = NULL WHERE estado = 'fila'");
    }
  });

  it('desmarcar «teste» compete com uma inscrição pela última vaga, 5 vezes: nunca passa de 10', async () => {
    for (let rodada = 0; rodada < 5; rodada++) {
      await q("UPDATE colaboradores SET teste = TRUE");
      const [t] = await lotar(1); await tx((c) => marcarTeste(c, t.id, true, admin));
      await lotar(9);
      const u = await usuario();
      const [m, id] = await Promise.all([tx((c) => marcarTeste(c, t.id, false, admin)), inscrever(u)]);
      expect(await ocupadas()).toBe(10);
      expect(await estado(id)).toBe(m.ok ? 'fila' : 'ativo');
      await q("UPDATE colaboradores SET estado = 'saiu', fila_desde = NULL WHERE estado = 'fila'");
    }
  });

  it('marcar «teste» (libera vaga) compete com inscrições: quem já esperava entra antes de quem chega', async () => {
    const base = await lotar(10);
    const [espera] = await lotar(1); expect(await estado(espera.id)).toBe('fila');
    const usuarios = await Promise.all(Array.from({ length: 6 }, usuario));
    const [, ...novos] = await Promise.all([tx((c) => marcarTeste(c, base[0].id, true, admin)), ...usuarios.map(inscrever)]);
    expect(await estado(espera.id)).toBe('ativo'); expect(await ocupadas()).toBe(10);
    for (const id of novos) expect(await estado(id as string)).toBe('fila');
  });
});
