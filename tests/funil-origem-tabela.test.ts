// Tabela completa de casos da origem do cadastro (21/12/2026): para cada pedido, o que o middleware grava em bf_acquisition
// e o que o cadastro (rota real, banco simulado que só captura os comandos) grava em utm_*, referrer, landing_page e acquisition_ref.
// O cadastro não grava `source` (a coluna não está no INSERT; conferido no último teste).
import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readFileSync } from 'node:fs';
import { MATCHER_MIDDLEWARE } from '@/lib/origemCadastro';
import { middleware } from '@/middleware';

vi.hoisted(() => { process.env.SECRET_KEY = 'chave-de-teste-descartavel-0123456789abcdef'; });
const h = vi.hoisted(() => ({ cmds: [] as { sql: string; params?: unknown[] }[] }));
vi.mock('@/lib/db', () => ({
  query: async (sql: string, params?: unknown[]) => {
    h.cmds.push({ sql, params });
    return { rows: /INSERT INTO users/.test(sql) ? [{ id: 'id-teste', email: 'a@b.invalid', name: 'T' }] : [], rowCount: 1 };
  },
}));
vi.mock('@/lib/email', () => ({ sendWelcomeEmail: async () => undefined }));
vi.mock('@/lib/sendThrottle', () => ({ consumeSendSlot: async () => false, clientIpFromHeaders: () => '127.0.0.1' }));
vi.spyOn(console, 'error').mockImplementation(() => {});

const APP = 'https://backfindr.com';
const NAV = { 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate' };
const RE = new RegExp(`^${MATCHER_MIDDLEWARE}$`);

type Cookie = Record<string, unknown>;
function roda(path: string, headers: Record<string, string> = {}, cookie?: Cookie) {
  const req = new NextRequest(`${APP}${path}`, { headers: { ...headers, ...(cookie ? { cookie: `bf_acquisition=${encodeURIComponent(JSON.stringify(cookie))}` } : {}) } });
  const res = middleware(req);
  const c = res.cookies.get('bf_acquisition');
  return c ? (JSON.parse(decodeURIComponent(c.value)) as Cookie) : null;
}
async function cadastra(cookie: Cookie | null) {
  h.cmds.length = 0;
  const { POST } = await import('@/app/api/v1/auth/register/route');
  const req = new NextRequest(`${APP}/api/v1/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie: `bf_acquisition=${encodeURIComponent(JSON.stringify(cookie))}` } : {}) }, body: JSON.stringify({ name: 'Teste', email: 'a@b.invalid', password: 'senha-de-teste-123' }) });
  expect((await POST(req)).status).toBe(201);
  const ins = h.cmds.find((c) => /INSERT INTO users/.test(c.sql))!.params!;
  const upd = h.cmds.find((c) => /UPDATE users SET acquisition_ref/.test(c.sql));
  return { utm_source: ins[4], utm_medium: ins[5], utm_campaign: ins[6], utm_content: ins[7], utm_term: ins[8], referrer: ins[9], landing_page: ins[10], acquisition_ref: upd ? upd.params![0] : null };
}

const CTA = '/flow/protect?item=celular&ref=furtos-e-roubos';
const PILOTO = '/furtos-e-roubos/pinheiros-sao-paulo';
const VAZIO = { utm_source: null, utm_medium: null, utm_campaign: null, utm_content: null, utm_term: null };
const ANTES = { ...VAZIO, referrer: null, landing_page: '/achados-perdidos/x' };

interface Caso { n: string; path: string; headers: Record<string, string>; cookie?: Cookie; esperaCookie: Cookie | null; esperaUsuario: Record<string, unknown> }
const U = (o: Record<string, unknown>) => ({ ...VAZIO, referrer: null, landing_page: null, acquisition_ref: null, ...o });
const casos: Caso[] = [
  { n: '1  visita direta, sem referer', path: PILOTO, headers: NAV, esperaCookie: null, esperaUsuario: U({}) },
  { n: '2  chegada por Google', path: '/achados-perdidos/sao-paulo', headers: { ...NAV, referer: 'https://www.google.com/' }, esperaCookie: { ...VAZIO, referrer: 'https://www.google.com/', landing_page: '/achados-perdidos/sao-paulo' }, esperaUsuario: U({ referrer: 'https://www.google.com/', landing_page: '/achados-perdidos/sao-paulo' }) },
  { n: '3  chegada por utm', path: '/?utm_source=instagram&utm_medium=bio&utm_campaign=c1', headers: NAV, esperaCookie: { ...VAZIO, utm_source: 'instagram', utm_medium: 'bio', utm_campaign: 'c1', referrer: null, landing_page: '/' }, esperaUsuario: U({ utm_source: 'instagram', utm_medium: 'bio', utm_campaign: 'c1', landing_page: '/' }) },
  { n: '4a clique no botão da página piloto (troca de página, ref)', path: CTA, headers: { rsc: '1', referer: `${APP}${PILOTO}` }, esperaCookie: { ...VAZIO, referrer: null, landing_page: PILOTO, ref: 'furtos-e-roubos' }, esperaUsuario: U({ landing_page: PILOTO, acquisition_ref: 'furtos-e-roubos' }) },
  { n: '4b botão aberto em página nova (documento, ref)', path: CTA, headers: { ...NAV, referer: `${APP}${PILOTO}` }, esperaCookie: { ...VAZIO, referrer: null, landing_page: PILOTO, ref: 'furtos-e-roubos' }, esperaUsuario: U({ landing_page: PILOTO, acquisition_ref: 'furtos-e-roubos' }) },
  { n: '5  troca de página interna, sem ref, sem cookie', path: '/pricing', headers: { rsc: '1', referer: `${APP}/` }, esperaCookie: { ...VAZIO, referrer: `${APP}/`, landing_page: '/pricing' }, esperaUsuario: U({ referrer: `${APP}/`, landing_page: '/pricing' }) },
  { n: '6  pré-carregamento do botão (prefetch)', path: CTA, headers: { rsc: '1', 'next-router-prefetch': '1', referer: `${APP}${PILOTO}` }, esperaCookie: null, esperaUsuario: U({}) },
  { n: '7a /manifest.json pedido pelo navegador (referer interno)', path: '/manifest.json', headers: { referer: `${APP}/`, 'sec-fetch-dest': 'manifest' }, esperaCookie: null, esperaUsuario: U({}) },
  { n: '7b /sw.js (referer interno)', path: '/sw.js', headers: { referer: `${APP}/`, 'sec-fetch-dest': 'serviceworker' }, esperaCookie: null, esperaUsuario: U({}) },
  { n: '7c /robots.txt', path: '/robots.txt', headers: { referer: `${APP}/` }, esperaCookie: null, esperaUsuario: U({}) },
  { n: '7d /sitemap.xml', path: '/sitemap.xml', headers: { referer: `${APP}/` }, esperaCookie: null, esperaUsuario: U({}) },
  { n: '8a já tem cookie (Google), abre página qualquer', path: '/pricing', headers: NAV, cookie: ANTES, esperaCookie: null, esperaUsuario: U({ landing_page: '/achados-perdidos/x' }) },
  { n: '8b já tem cookie (Google), clica no botão com ref', path: CTA, headers: { rsc: '1', referer: `${APP}${PILOTO}` }, cookie: ANTES, esperaCookie: { ...ANTES, ref: 'furtos-e-roubos' }, esperaUsuario: U({ landing_page: '/achados-perdidos/x', acquisition_ref: 'furtos-e-roubos' }) },
  { n: '8c já tem cookie com ref, clica em outro botão com ref', path: '/flow/protect?ref=outro', headers: { rsc: '1', referer: `${APP}/x` }, cookie: { ...ANTES, ref: 'primeiro' }, esperaCookie: null, esperaUsuario: U({ landing_page: '/achados-perdidos/x', acquisition_ref: 'primeiro' }) },
];

describe('origem do cadastro: tabela completa (middleware real + cadastro real, banco simulado)', () => {
  const linhas: string[] = [];
  for (const c of casos) {
    it(c.n, async () => {
      vi.stubEnv('ORIGEM_REF_ATIVO', '1');
      const path = c.path.split('?')[0];
      const passaMatcher = RE.test(path);
      // Arquivos auxiliares nem chegam ao middleware (o matcher os exclui); e, se chegassem, também não gravariam.
      if (/^\/(manifest\.json|sw\.js|robots\.txt|sitemap\.xml)$/.test(path)) expect(passaMatcher).toBe(false);
      else expect(passaMatcher).toBe(true);
      const gravado = roda(c.path, c.headers, c.cookie);
      expect(gravado).toEqual(c.esperaCookie);
      const cookieFinal = gravado ?? c.cookie ?? null;
      const usuario = await cadastra(cookieFinal);
      expect(usuario).toEqual(c.esperaUsuario);
      linhas.push(`${c.n} | matcher:${passaMatcher ? 'passa' : 'exclui'} | cookie:${gravado ? JSON.stringify(gravado) : '(nada gravado)'} | usuário:${JSON.stringify(usuario)}`);
      vi.unstubAllEnvs();
    });
  }
  it('com ORIGEM_REF_ATIVO desligado o cadastro nunca grava acquisition_ref (mesmo com ref no cookie)', async () => {
    vi.stubEnv('ORIGEM_REF_ATIVO', '');
    const u = await cadastra({ ...VAZIO, referrer: null, landing_page: PILOTO, ref: 'furtos-e-roubos' });
    expect(u).toEqual(U({ landing_page: PILOTO }));
    expect(h.cmds.some((c) => /acquisition_ref/.test(c.sql))).toBe(false);
    vi.unstubAllEnvs();
  });
  it('o cadastro não grava `source` (não existe no INSERT nem no UPDATE do cadastro)', () => {
    const f = readFileSync('src/app/api/v1/auth/register/route.ts', 'utf8');
    expect(/\bsource\b/.test(f.replace(/utm_source/g, ''))).toBe(false);
  });
  it('imprime a tabela', () => { console.log('\n' + linhas.join('\n')); });
});

// REGRESSÃO: padrões de landing_page dos 53 usuários dos últimos 90 dias (contagem em produção, só SELECT, 20/12/2026).
// O comportamento ANTIGO (middleware da main) está reproduzido abaixo como referência, e o novo tem de gravar o mesmo nesses casos.
function antigo(path: string, referer: string | null, qs: string) {
  const sp = new URLSearchParams(qs); const g = (k: string) => sp.get(k);
  const sinal = g('utm_source') || g('utm_medium') || g('utm_campaign') || g('utm_content') || g('utm_term') || referer;
  if (!sinal) return null;
  return { utm_source: g('utm_source'), utm_medium: g('utm_medium'), utm_campaign: g('utm_campaign'), utm_content: g('utm_content'), utm_term: g('utm_term'), referrer: referer, landing_page: path };
}
describe('regressão da atribuição: os padrões reais de landing_page seguem gravados do mesmo jeito que na main', () => {
  const padroes: [string, string, string | null, string][] = [
    ['/achados-perdidos/... (36 usuários)', '/achados-perdidos/sao-paulo', 'https://www.google.com/', ''],
    ['/achados-perdidos/... com utm', '/achados-perdidos/rio-de-janeiro', null, 'utm_source=google&utm_medium=cpc&utm_campaign=c'],
    ['/ (12 usuários)', '/', 'https://www.google.com/', ''],
    ['/ com utm', '/', null, 'utm_source=instagram&utm_medium=bio'],
    ['/objeto/... (2 usuários)', '/objeto/ABC123', 'https://l.instagram.com/', ''],
    ['/flow/lost (1 usuário)', '/flow/lost', 'https://www.google.com/', ''],
    ['/achei (1 usuário)', '/achei', 'https://www.facebook.com/', ''],
  ];
  for (const [nome, path, ref, qs] of padroes) {
    it(nome, () => {
      const novo = roda(path + (qs ? `?${qs}` : ''), { ...NAV, ...(ref ? { referer: ref } : {}) });
      expect(novo).toEqual(antigo(path, ref, qs));
    });
  }
  it('o único padrão que deixa de ser gravado é /manifest.json (1 usuário, a conta de teste de 20/12): era o defeito', () => {
    expect(antigo('/manifest.json', `${APP}/`, '')).not.toBeNull();
    expect(roda('/manifest.json', { referer: `${APP}/`, 'sec-fetch-dest': 'manifest' })).toBeNull();
  });
});
