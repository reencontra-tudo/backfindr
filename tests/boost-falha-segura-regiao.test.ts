// Boost (07/12/2026): falha segura na ativação e Boost só no Brasil. Banco, Mercado Pago e e-mail SIMULADOS: nenhuma chamada real.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { ocorrenciaForaDoBrasil, MSG_BOOST_FORA_DO_BRASIL } from '@/lib/regiaoBoost';

const st = vi.hoisted(() => ({
  sqls: [] as string[], txSqls: [] as string[], preferencias: [] as unknown[], emails: [] as string[],
  objeto: {} as Record<string, unknown>, config: 'true' as string | null, erroNaConfig: false, pagamento: null as unknown, avisos: [] as Record<string, unknown>[],
}));

vi.mock('@/lib/db', () => ({
  query: vi.fn(async (sql: string) => {
    st.sqls.push(sql);
    if (sql.includes("key = 'payments_enabled'")) {
      if (st.erroNaConfig) throw new Error('banco indisponível (simulado)');
      return { rows: st.config === null ? [] : [{ value: st.config }] };
    }
    if (sql.includes('FROM payment_settings')) return { rows: [] };
    if (sql.includes('JOIN users u')) return { rows: st.avisos };
    if (sql.includes('FROM objects o')) return { rows: st.avisos };
    if (sql.includes('FROM objects')) return { rows: [st.objeto] };
    return { rows: [{ id: 'b1' }] };
  }),
  getClient: vi.fn(async () => ({
    query: async (sql: string) => {
      st.txSqls.push(sql);
      if (sql.includes('SELECT user_id FROM objects')) return { rows: [{ user_id: USUARIO }] };
      return { rows: [], rowCount: 1 };
    },
    release: () => {},
  })),
}));
vi.mock('@/lib/jwt', () => ({ verifyToken: () => ({ sub: USUARIO }), extractTokenFromHeader: () => 't' }));
vi.mock('@/lib/events', () => ({ Events: new Proxy({}, { get: () => () => Promise.resolve() }) }));
vi.mock('@/lib/adminGuard', () => ({ requireAdmin: async () => ({ user: {} }) }));
vi.mock('@/lib/emailSend', () => ({ deliverEmail: async (e: { to: string }) => { st.emails.push(e.to); return { ok: true }; } }));
vi.mock('mercadopago', () => ({
  MercadoPagoConfig: class { constructor(_: unknown) {} },
  Preference: class { async create(a: { body: unknown }) { st.preferencias.push(a.body); return { id: 'p', init_point: 'https://x', sandbox_init_point: 'https://y' }; } },
  Payment: class { async get() { return st.pagamento; } },
}));
vi.spyOn(console, 'error').mockImplementation(() => {});
vi.spyOn(console, 'warn').mockImplementation(() => {});
vi.spyOn(console, 'log').mockImplementation(() => {});

import { POST as boost } from '@/app/api/v1/boost/route';
import { POST as checkout } from '@/app/api/v1/checkout/mercadopago/route';
import { POST as webhook } from '@/app/api/v1/webhooks/mercadopago/route';
import { GET as previaAvisos, POST as enviarAvisos } from '@/app/api/v1/admin/boost-notifications/route';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const OBJETO = '22222222-2222-4222-8222-222222222222';
const BRASIL = { id: OBJETO, title: 'Chave', status: 'lost', latitude: '-23.55', longitude: '-46.63', location: 'Centro, São Paulo' };
const FORA = { id: OBJETO, title: 'Keys', status: 'lost', latitude: '40.71', longitude: '-74.00', location: 'New York, United States' };

const req = (url: string, corpo?: unknown) => new NextRequest(`http://localhost${url}`, {
  method: corpo ? 'POST' : 'GET', headers: { 'content-type': 'application/json', authorization: 'Bearer t' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}),
});
const pedirBoost = () => boost(req('/api/v1/boost', { object_id: OBJETO, type: '7d' }));
const gravou = () => st.sqls.some((s) => /INSERT INTO boosts|UPDATE objects/.test(s));

beforeEach(() => {
  st.sqls = []; st.txSqls = []; st.preferencias = []; st.emails = []; st.avisos = [];
  st.objeto = BRASIL; st.config = 'true'; st.erroNaConfig = false; st.pagamento = null;
  process.env.MP_ACCESS_TOKEN = 'TEST-x'; delete process.env.MP_WEBHOOK_SECRET; delete process.env.COMISSAO_SOMBRA;
});

describe('falha segura na ativação do Boost', () => {
  it.each([
    ['configuração ausente', () => { st.config = null; }],
    ['erro de leitura', () => { st.erroNaConfig = true; }],
    ['valor desconhecido', () => { st.config = 'TRUE '; }],
  ])('%s: 503 com mensagem clara, nada gravado, nada cobrado', async (_nome, preparar) => {
    preparar();
    const r = await pedirBoost();
    expect(r.status).toBe(503);
    expect((await r.json()).detail).toMatch(/Nada foi ativado nem cobrado/);
    expect(gravou()).toBe(false); expect(st.preferencias).toHaveLength(0);
  });

  it("pagamentos ligados ('true'): cria a preferência e NÃO ativa antes do pagamento", async () => {
    const r = await pedirBoost();
    expect(r.status).toBe(200); expect(st.preferencias).toHaveLength(1); expect(gravou()).toBe(false);
  });

  it("modo teste gravado de propósito ('false'): continua como antes", async () => {
    st.config = 'false';
    const r = await pedirBoost();
    expect(r.status).toBe(200); expect(gravou()).toBe(true); expect(st.preferencias).toHaveLength(0);
  });
});

describe('aviso do Mercado Pago (código não alterado)', () => {
  const avisar = () => webhook(req('/api/v1/webhooks/mercadopago', { type: 'payment', data: { id: '9' } }));
  const metadata = { type: 'boost', boost_type: 'boost_7', object_id: OBJETO, user_id: USUARIO, days: '7' };

  it.each(['pending', 'rejected'])('pagamento %s: não ativa', async (status) => {
    st.pagamento = { status, metadata };
    expect((await (await avisar()).json()).status).toBe('not_approved');
    expect(st.txSqls).toHaveLength(0); expect(gravou()).toBe(false);
  });

  it('pagamento aprovado: ativa', async () => {
    st.pagamento = { status: 'approved', transaction_amount: 9.9, metadata };
    expect((await (await avisar()).json()).status).toBe('processed');
    expect(st.txSqls.some((s) => s.includes('INSERT INTO boosts'))).toBe(true);
  });
});

describe('qual ocorrência está comprovadamente fora do Brasil', () => {
  it.each([
    ['Nova York', FORA],
    ['Lisboa', { latitude: 38.72, longitude: -9.14 }],
    ['Buenos Aires', { latitude: -34.6, longitude: -58.38 }],
    ['registro antigo, coordenadas dentro do texto', { location: JSON.stringify({ lat: 51.5, lng: -0.12, address: 'London' }) }],
    ['formato que a tela recebe', { location: { lat: 40.71, lng: -74, address: 'New York' } }],
  ])('fora: %s', (_n, o) => expect(ocorrenciaForaDoBrasil(o)).toBe(true));

  it.each([
    ['São Paulo', BRASIL],
    ['Oiapoque (norte)', { latitude: 3.84, longitude: -51.83 }],
    ['Chuí (sul)', { latitude: -33.69, longitude: -53.46 }],
    ['Mâncio Lima (oeste)', { latitude: -7.61, longitude: -72.9 }],
    ['Fernando de Noronha', { latitude: -3.85, longitude: -32.42 }],
    ['sem localização', {}],
    ['só o texto do endereço', { location: 'Miami' }],
    ['coordenada vazia', { latitude: '', longitude: '' }],
    ['só uma coordenada', { latitude: 40.7, longitude: null }],
    ['(0, 0)', { latitude: 0, longitude: 0 }],
    ['coordenada impossível', { latitude: 400, longitude: 10 }],
    ['latitude e longitude trocadas', { latitude: -46.63, longitude: -23.55 }],
    ['ponto fora, mas o endereço diz Brasil', { latitude: 40.7, longitude: -74, location: 'Rua A, Recife, Brasil' }],
    ['nada', null],
  ])('Brasil ou desconhecida: %s', (_n, o) => expect(ocorrenciaForaDoBrasil(o)).toBe(false));
});

describe('fora do Brasil o servidor não cobra nem ativa', () => {
  const pedirCheckout = () => checkout(req('/api/v1/checkout/mercadopago', { type: 'boost', boost_type: 'boost_7', object_id: OBJETO }));

  it.each(['true', 'false'])("rota do Boost com payments_enabled '%s': 403 com a mensagem, sem preferência e sem ativação", async (config) => {
    st.objeto = FORA; st.config = config;
    const r = await pedirBoost();
    expect(r.status).toBe(403); expect((await r.json()).detail).toBe(MSG_BOOST_FORA_DO_BRASIL);
    expect(gravou()).toBe(false); expect(st.preferencias).toHaveLength(0);
  });

  it('rota de checkout: 403 e nenhuma preferência', async () => {
    st.objeto = FORA;
    const r = await pedirCheckout();
    expect(r.status).toBe(403); expect((await r.json()).error).toBe(MSG_BOOST_FORA_DO_BRASIL);
    expect(st.preferencias).toHaveLength(0);
  });

  it('localização desconhecida: checkout como antes', async () => {
    st.objeto = { status: 'lost', latitude: null, longitude: null, location: null };
    expect((await pedirCheckout()).status).toBe(200); expect(st.preferencias).toHaveLength(1);
  });

  it('aviso por e-mail que oferece Boost não sai para ocorrência de fora; a prévia conta igual', async () => {
    st.avisos = [
      { ...BRASIL, object_id: 'br', user_id: 'u1', email: 'br@example.test', name: 'A' },
      { ...FORA, object_id: 'us', user_id: 'u2', email: 'us@example.test', name: 'B' },
    ];
    const previa = await (await previaAvisos(req('/api/v1/admin/boost-notifications'))).json();
    expect((previa.preview ?? previa.data.preview).every((p: { count: number }) => p.count === 1)).toBe(true);
    await enviarAvisos(req('/api/v1/admin/boost-notifications', {}));
    expect(st.emails.length).toBeGreaterThan(0);
    expect(new Set(st.emails)).toEqual(new Set(['br@example.test']));
  });
});
