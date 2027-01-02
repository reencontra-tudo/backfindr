// Exclusão de conta com o esquema que o repositório monta (migration 039) e a lista de tentativas de contato.
// Postgres REAL (pulado sem TEST_DATABASE_URL), em banco próprio. Tabelas sem migration vêm do SQL das rotas de migração.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Pool } from 'pg';
import { NextRequest } from 'next/server';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const h = vi.hoisted(() => ({ pool: null as null | { query: (sql: string, p?: unknown[]) => Promise<unknown> } }));
vi.mock('@/lib/db', () => ({ query: (sql: string, p?: unknown[]) => h.pool!.query(sql, p) }));
vi.mock('@/lib/adminGuard', () => ({ requireAdmin: async () => ({ user: { id: 'admin-de-teste' } }) }));

import { GET } from '@/app/api/v1/admin/matches/[id]/contact-attempts/route';

const TEST_DB = process.env.TEST_DATABASE_URL;
const ler = (arquivo: string) => readFileSync(path.join(__dirname, '..', arquivo), 'utf8');
const M039 = 'src/db/migrations/039_exclusao_conta_trilhas.sql';
// Fora: municípios e RLS, que dependem de tabelas-base que não estão no repositório. Nenhuma delas aponta para users.
const FORA = /^(009|010|011|012|013|018|019|039)_/;

function esquema(): string[] {
  const sql = [`CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text, email text);
    CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id) ON DELETE CASCADE, status text DEFAULT 'lost', title text, source text, created_at timestamp DEFAULT now());
    CREATE TABLE matches (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lost_object_id uuid REFERENCES objects(id) ON DELETE CASCADE, found_object_id uuid REFERENCES objects(id) ON DELETE CASCADE, object_id uuid)`];
  for (const rota of ['admin/migrate-tables', 'admin/migrate', 'admin/analytics/migrate', 'admin/push/migrate', 'admin/social/migrate', 'portaria/migrate']) {
    for (const m of ler(`src/app/api/v1/${rota}/route.ts`).matchAll(/`\s*((?:CREATE TABLE|ALTER TABLE)[\s\S]*?)`/g)) sql.push(m[1]);
  }
  sql.push(ler('docs/migrations/object_events.sql'));
  for (const f of readdirSync(path.join(__dirname, '../src/db/migrations')).sort()) if (!FORA.test(f)) sql.push(ler(`src/db/migrations/${f}`));
  return sql;
}

describe.skipIf(!TEST_DB)('exclusão de conta com o esquema do repositório', () => {
  let pool: Pool;
  const q = async (sql: string, p: unknown[] = []) => (await pool.query(sql, p)).rows;
  const ins = async (tabela: string, v: Record<string, unknown>): Promise<string> => {
    const c = Object.keys(v);
    const [linha] = await q(`INSERT INTO ${tabela} (${c.join(',')}) VALUES (${c.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(v));
    return linha.id;
  };
  const conta = (nome: string) => ins('users', { name: nome, email: `${nome.split(' ')[0].toLowerCase()}@teste.invalid` });
  const excluir = (id: string) => q('DELETE FROM users WHERE id = $1', [id]);

  // Um par de ocorrências de terceiros com o match, onde a conta registra o contato.
  const parDeTerceiro = async () => {
    const dono = await conta('Dono Terceiro');
    const a = await ins('objects', { user_id: dono }); const b = await ins('objects', { user_id: dono });
    return { dono, objeto: a, match: await ins('matches', { lost_object_id: a, found_object_id: b }) };
  };
  const contato = (match: string, objeto: string, por: string, quando: string) =>
    ins('signal_contact_attempts', { match_id: match, object_id: objeto, contacted_by: por, channel: 'whatsapp', status: 'conectou', notes: 'nota', attempted_at: quando });
  const lista = async (match: string) => {
    const r = await GET(new NextRequest('http://localhost/api'), { params: { id: match } });
    expect(r.status).toBe(200);
    return (await r.json()).items as Array<Record<string, unknown>>;
  };

  // Uma linha em CADA tabela e coluna que aponta para users.
  const linhaEmTudo = async (u: string) => {
    const obj = await ins('objects', { user_id: u });
    const t = await parDeTerceiro();
    await contato(t.match, t.objeto, u, '2027-01-02T10:00:00Z');
    const colab = await ins('colaboradores', { slug: 'colab-um', codigo_curto: 'ABCD', nome: 'Colab', user_id: u, verificado_por: u });
    await ins('auditoria', { ator_id: u, acao: 'teste_acao', alvo_tipo: 'objeto', alvo_id: 'x' });
    await ins('colaborador_lancamentos', { colaborador_id: colab, tipo: 'ajuste_admin', valor_centavos: 100, chave_idempotencia: 'chave-1', criado_por: u });
    await ins('colaborador_saques', { colaborador_id: colab, valor_centavos: 100, decidido_por: u });
    await ins('colaborador_sinais', { colaborador_id: colab, tipo: 'pagador_repetido', chave: 'chave-sinal', decidido_por: u });
    await ins('colaborador_verificacoes', { colaborador_id: colab, codigo: 'BF-ABCD-EFGH', canal_url: 'https://exemplo.invalid/c', decidido_por: u });
    await ins('programa_config', { chave: 'chave_de_teste', valor: '1', criado_por: u });
    await ins('public_signal_evidence', { source_url: 'https://exemplo.invalid/1', source_type: 'press_rss', reviewed_by: u });
    await ins('analytics_tokens', { access_token: 'valor-falso', user_id: u });
    const boost = { object_id: obj, user_id: u };
    await ins('boosts', boost);
    await ins('boost_notifications', { ...boost, day: 1 });
    await ins('subscriptions', { user_id: u, plan_slug: 'free', provider: 'teste' });
    await ins('team_invites', { email: 'convite@teste.invalid', token: 'valor-falso', invited_by: u });
    await ins('email_campaigns', { subject: 's', body_html: 'b', created_by: u });
    await ins('reports', { reporter_id: u, resolved_by: u });
    await ins('email_suppressions', { email_hash: 'hash-1', reason: 'manual', user_id: u });
    await ins('email_messages', { resend_id: 'r1', category: 'service', source: 's', subject: 's', user_id: u });
    await q('INSERT INTO email_preferences (user_id) VALUES ($1)', [u]);
    await q(`INSERT INTO notification_preferences (user_id, event, channel) VALUES ($1,'match','app')`, [u]);
    await ins('reactivation_emails', { object_id: obj, user_id: u });
    await ins('object_events', { object_id: obj, type: 'teste', title: 't', user_id: u });
    await q(`INSERT INTO object_imeis (object_id, user_id, posicao, imei_hash, imei_cifrado) VALUES ($1,$2,1,$3,'x')`, [obj, u, 'a'.repeat(64)]);
    // Uma disputa é sempre entre contas diferentes (src/lib/imei/armazenar.ts).
    await ins('imei_disputas', { imei_hash: 'h', object_id: obj, outro_object_id: t.objeto, user_id: u, outro_user_id: t.dono });
    await ins('imei_disputas', { imei_hash: 'h2', object_id: t.objeto, outro_object_id: obj, user_id: t.dono, outro_user_id: u });
    await ins('politica_aceites', { user_id: u, versao: '2027' });
    const conversa = await ins('conversas', { primeira_mensagem: 'oi', achador_id: u, dono_id: u, encerrada_por: u, denunciada_por: u });
    await ins('mensagens_conversa', { conversa_id: conversa, texto: 'oi', autor_id: u });
    const cond = await ins('condominios', { slug: 'c1', nome: 'C', endereco: 'rua', cidade: 'x', estado: 'SP', criado_por: u });
    await ins('unidades', { condominio_id: cond, numero: '1', user_id: u });
    await ins('porteiros', { condominio_id: cond, user_id: u });
    await ins('encomendas', { condominio_id: cond, morador_id: u, porteiro_id: u, entregue_para_id: u });
    const custodia = await ins('custodias', { remetente_id: u, destinatario_user_id: u, custodiante_id: u, destinatario_nome: 'n', destinatario_contato: 'c', descricao: 'd', qr_code: 'Q1', link_token: 'L1' });
    await ins('custody_eventos', { custodia_id: custodia, tipo: 't', user_id: u });
    const estab = await ins('estabelecimentos', { nome: 'E', slug: 'e1', endereco: 'rua', criado_por: u });
    await ins('entregadores', { user_id: u });
    const entrega = await ins('entregas', { estabelecimento_id: estab, cliente_nome: 'n', cliente_telefone: '0', cliente_endereco: 'r', qr_code: 'Q2', link_token: 'L2', cliente_user_id: u, entregador_user_id: u });
    await ins('entrega_eventos', { entrega_id: entrega, tipo: 't', user_id: u });
    return { obj, colab };
  };
  const chavesParaUsers = () => q(`SELECT conrelid::regclass::text AS tabela, a.attname AS coluna FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1] WHERE c.contype = 'f' AND c.confrelid = 'users'::regclass ORDER BY 1, 2`);

  beforeAll(async () => {
    const adm = new Pool({ connectionString: TEST_DB });
    if ((await adm.query(`SELECT 1 FROM pg_database WHERE datname='backfindr_exclusao_completa_test'`)).rows.length === 0) await adm.query('CREATE DATABASE backfindr_exclusao_completa_test');
    await adm.end();
    const url = new URL(TEST_DB as string); url.pathname = '/backfindr_exclusao_completa_test';
    pool = new Pool({ connectionString: url.toString() });
    h.pool = pool;
  });
  beforeEach(async () => {
    await q('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
    for (const sql of esquema()) await pool.query(sql);
  });
  afterAll(async () => { await pool?.end(); });

  it('usuário com linha em todas as tabelas que apontam para users: a exclusão não dá erro depois da 039', async () => {
    const u = await conta('Conta Alvo');
    await linhaEmTudo(u);
    const chaves = await chavesParaUsers();
    expect(chaves).toHaveLength(49);
    for (const { tabela, coluna } of chaves) {
      const [{ n }] = await q(`SELECT count(*)::int AS n FROM ${tabela} WHERE ${coluna} = $1`, [u]);
      expect(n, `${tabela}.${coluna} sem linha`).toBeGreaterThan(0);
    }
    await expect(excluir(u)).rejects.toThrow(); // antes da 039 barra
    await q(ler(M039));
    await excluir(u);
    expect(await q('SELECT id FROM users WHERE id = $1', [u])).toHaveLength(0);
    for (const [tabela, coluna] of [['auditoria', 'ator_id'], ['colaborador_lancamentos', 'criado_por'], ['signal_contact_attempts', 'contacted_by']]) {
      expect(await q(`SELECT ${coluna} AS id FROM ${tabela}`), tabela).toEqual([{ id: u }]);
    }
  });

  it('continua barrando: Boost com comissão no livro (colaborador_lancamentos.boost_id, fora da 039)', async () => {
    const u = await conta('Conta Alvo');
    const { obj, colab } = await linhaEmTudo(u);
    const boost = await ins('boosts', { object_id: obj, user_id: u });
    await ins('colaborador_lancamentos', { colaborador_id: colab, tipo: 'comissao', valor_centavos: 100, chave_idempotencia: 'chave-boost', boost_id: boost });
    await q(ler(M039));
    await expect(excluir(u)).rejects.toThrow(/colaborador_lancamentos_boost_id_fkey/);
  });

  // Risco que a 039 NÃO resolve: se a chave de objects.user_id for mais nova que as de conversas (ex.: banco recriado
  // a partir de um dump), excluir o dono que encerrou uma conversa sobre a própria ocorrência falha.
  it('continua barrando conforme a ordem das chaves: dono que encerrou conversa sobre a própria ocorrência', async () => {
    const u = await conta('Conta Alvo'); const outro = await conta('Outra Pessoa');
    const obj = await ins('objects', { user_id: u });
    await ins('conversas', { primeira_mensagem: 'oi', object_id: obj, dono_id: u, achador_id: outro, encerrada_por: u });
    await q(ler(M039));
    await q(`ALTER TABLE objects DROP CONSTRAINT objects_user_id_fkey,
      ADD CONSTRAINT objects_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`);
    await expect(excluir(u)).rejects.toThrow(/conversas_object_id_fkey/);
  });

  it('lista de contatos: com a conta existente o nome é o mesmo; excluída, vêm os mesmos registros com "Conta excluída"', async () => {
    const sai = await conta('Ana Sai'); const fica = await conta('Bia Fica');
    const t = await parDeTerceiro();
    await contato(t.match, t.objeto, sai, '2027-01-02T10:00:00Z');
    await contato(t.match, t.objeto, fica, '2027-01-02T11:00:00Z');
    await contato(t.match, t.objeto, sai, '2027-01-02T12:00:00Z');
    const antes = await lista(t.match);
    expect(antes.map((i) => i.contacted_by_name)).toEqual(['Ana Sai', 'Bia Fica', 'Ana Sai']);
    await q(ler(M039));
    expect(await lista(t.match)).toEqual(antes);
    await excluir(sai);
    const depois = await lista(t.match);
    expect(depois).toEqual(antes.map((i) => (i.contacted_by_name === 'Ana Sai' ? { ...i, contacted_by_name: 'Conta excluída' } : i)));
  });
});
