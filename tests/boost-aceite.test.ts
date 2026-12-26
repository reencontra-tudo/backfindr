// Boost: aviso de «sem reembolso» + caixa de aceite + registro por compra (BOOST_ACEITE_ATIVO, desligado por padrão).
// Banco e Mercado Pago SIMULADOS: nenhuma cobrança, nenhuma preferência de pagamento real.
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readFileSync } from 'node:fs';
import { SECOES_TERMOS } from '@/lib/legal/termos';
import { SECOES_POLITICA } from '@/lib/legal/politica';
import { VERSAO_AVISO_BOOST, textoAvisoBoost, TEXTO_CAIXA_BOOST, PLANO_DIAS } from '@/lib/legal/avisoBoost';
import { VERSAO_TEXTOS_LEGAIS } from '@/lib/legal/versao';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const OBJETO = '22222222-2222-4222-8222-222222222222';
const st = vi.hoisted(() => ({ calls: [] as { sql: string; params: unknown[] }[], preferencias: [] as unknown[], falhaAceite: false }));

vi.mock('@/lib/db', () => ({
  query: vi.fn(async (sql: string, params: unknown[] = []) => {
    st.calls.push({ sql, params });
    if (sql.includes('INSERT INTO boost_aceites')) { if (st.falhaAceite) throw new Error('relation boost_aceites does not exist (simulado)'); return { rows: [{ id: 'aceite-1' }] }; }
    if (sql.includes("key = 'payments_enabled'")) return { rows: [{ value: 'true' }] };
    if (sql.includes('FROM payment_settings')) return { rows: [] };
    if (sql.includes('FROM objects')) return { rows: [{ id: OBJETO, title: 'Celular', status: 'lost', latitude: null, longitude: null, location: null }] };
    return { rows: [] };
  }),
}));
vi.mock('@/lib/jwt', () => ({ verifyToken: () => ({ sub: USUARIO }), extractTokenFromHeader: () => 't' }));
vi.mock('mercadopago', () => ({
  MercadoPagoConfig: class { constructor(_: unknown) {} },
  Preference: class { async create(a: { body: unknown }) { st.preferencias.push(a.body); return { id: 'pref-1', init_point: 'https://x', sandbox_init_point: 'https://y' }; } },
}));
vi.spyOn(console, 'error').mockImplementation(() => {});

const post = (url: string, body: unknown) => new NextRequest(`http://localhost${url}`, { method: 'POST', headers: { authorization: 'Bearer t', 'content-type': 'application/json' }, body: JSON.stringify(body) });
const aceite = { aceito: true, versao: VERSAO_AVISO_BOOST };
const inserts = () => st.calls.filter((c) => c.sql.includes('INSERT INTO boost_aceites'));

beforeEach(() => { st.calls = []; st.preferencias = []; st.falhaAceite = false; vi.stubEnv('MP_ACCESS_TOKEN', 'APP_USR-simulado'); });
afterEach(() => { vi.unstubAllEnvs(); });

describe('rota /api/v1/boost', () => {
  it('flag DESLIGADA: fluxo antigo idêntico (cria a preferência sem aceite e sem tocar em boost_aceites)', async () => {
    const { POST } = await import('@/app/api/v1/boost/route');
    const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type: '30d' }));
    expect(r.status).toBe(200); expect(st.preferencias).toHaveLength(1);
    expect(st.calls.some((c) => c.sql.includes('boost_aceites'))).toBe(false);
  });
  it('flag LIGADA sem aceite: o servidor recusa e NÃO cria a preferência', async () => {
    vi.stubEnv('BOOST_ACEITE_ATIVO', '1');
    const { POST } = await import('@/app/api/v1/boost/route');
    for (const corpo of [{}, { aceite_boost: { aceito: false, versao: VERSAO_AVISO_BOOST } }, { aceite_boost: { aceito: true, versao: '1999-01-01:boost' } }, { aceite_boost: { aceito: 'true', versao: VERSAO_AVISO_BOOST } }]) {
      const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type: '7d', ...corpo }));
      expect(r.status).toBe(400); expect((await r.json()).codigo).toBe('aceite_boost_obrigatorio');
    }
    expect(st.preferencias).toHaveLength(0); expect(inserts()).toHaveLength(0);
  });
  it('flag LIGADA com aceite: grava versão, plano e data (servidor) ANTES da preferência e depois guarda o id da preferência', async () => {
    vi.stubEnv('BOOST_ACEITE_ATIVO', '1'); vi.stubEnv('BOOST_ALERTA_AREA_VENDA_ATIVO', '1');   // o plano 'alert' só passa com a venda ligada (tests/boost-desenho.test.ts)
    const { POST } = await import('@/app/api/v1/boost/route');
    for (const [type, dias] of [['7d', 7], ['30d', 30], ['alert', 7]] as const) {
      st.calls = []; st.preferencias = [];
      const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type, aceite_boost: aceite }));
      expect(r.status).toBe(200); expect(st.preferencias).toHaveLength(1);
      const ins = inserts(); expect(ins).toHaveLength(1);
      expect(ins[0].params).toEqual([USUARIO, OBJETO, type, dias, VERSAO_AVISO_BOOST]);
      expect(st.calls.some((c) => c.sql.includes('UPDATE boost_aceites SET preference_id') && c.params[1] === 'pref-1')).toBe(true);
    }
  });
  it('flag LIGADA e registro falha: a compra NÃO prossegue (oposto do cadastro)', async () => {
    vi.stubEnv('BOOST_ACEITE_ATIVO', '1'); st.falhaAceite = true;
    const { POST } = await import('@/app/api/v1/boost/route');
    const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type: '30d', aceite_boost: aceite }));
    expect(r.status).toBe(503); expect((await r.json()).codigo).toBe('aceite_boost_nao_registrado');
    expect(st.preferencias).toHaveLength(0);
  });
});

describe('rota /api/v1/checkout/mercadopago (type=boost)', () => {
  const corpo = (extra: object = {}) => ({ type: 'boost', boost_type: 'boost_30', object_id: OBJETO, ...extra });
  it('flag desligada: igual a antes', async () => {
    const { POST } = await import('@/app/api/v1/checkout/mercadopago/route');
    const r = await POST(post('/api/v1/checkout/mercadopago', corpo())); expect(r.status).toBe(200); expect(st.preferencias).toHaveLength(1);
    expect(st.calls.some((c) => c.sql.includes('boost_aceites'))).toBe(false);
  });
  it('flag ligada: sem aceite recusa; com aceite grava o plano certo; falha no registro bloqueia', async () => {
    vi.stubEnv('BOOST_ACEITE_ATIVO', '1');
    const { POST } = await import('@/app/api/v1/checkout/mercadopago/route');
    expect((await POST(post('/api/v1/checkout/mercadopago', corpo()))).status).toBe(400); expect(st.preferencias).toHaveLength(0);
    expect((await POST(post('/api/v1/checkout/mercadopago', corpo({ aceite_boost: aceite })))).status).toBe(200);
    expect(inserts()[0].params).toEqual([USUARIO, OBJETO, '30d', 30, VERSAO_AVISO_BOOST]);
    st.falhaAceite = true; st.preferencias = [];
    expect((await POST(post('/api/v1/checkout/mercadopago', corpo({ aceite_boost: aceite })))).status).toBe(503); expect(st.preferencias).toHaveLength(0);
  });
});

describe('textos e telas', () => {
  const todos = (secs: { paragrafos?: string[]; itens?: string[] }[]) => secs.flatMap((s) => [...(s.paragrafos ?? []), ...(s.itens ?? [])]).join('\n');
  it('o aviso existe nos dois planos (e no alerta) e deixa claro: começa já, sem reembolso, exceção por falha nossa, canal', () => {
    for (const p of ['7d', '30d', 'alert'] as const) {
      const t = textoAvisoBoost(p).join(' ');
      expect(t).toContain('começa assim que o pagamento é confirmado'); expect(t).toContain('não há reembolso nem desistência');
      expect(t).toContain('falha nossa'); expect(t).toContain('legal@backfindr.com'); expect(t).toContain(`${PLANO_DIAS[p]} dias`);
    }
    expect(textoAvisoBoost('30d').join(' ')).toMatch(/30 dias\. É um prazo longo.*não é devolvido, nem em parte/);
  });
  it('texto da caixa exato e nenhum texto novo usa a palavra «proporcional» nem promete recuperação', () => {
    expect(TEXTO_CAIXA_BOOST).toBe('Quero que o Boost comece agora e entendo que, depois do pagamento, não poderei desistir nem pedir reembolso, salvo falha do serviço. Abro mão do direito de arrependimento de 7 dias.');
    const tudo = [todos(SECOES_TERMOS), todos(SECOES_POLITICA), textoAvisoBoost('7d').join(' '), textoAvisoBoost('30d').join(' '), TEXTO_CAIXA_BOOST, readFileSync('src/app/pricing/client.tsx', 'utf8')].join('\n');
    expect(tudo.toLowerCase()).not.toContain('proporcional');
    expect(textoAvisoBoost('30d').join(' ').toLowerCase()).not.toMatch(/recuper|garante a/);   // só o limite honesto («não garante que o objeto seja encontrado»)
  });
  it('Termos §10 contêm a regra; a Política registra o aceite; a versão dos textos subiu', () => {
    const t = todos(SECOES_TERMOS);
    expect(t).toContain('Sem reembolso depois do pagamento'); expect(t).toContain('planos de 7 e de 30 dias'); expect(t).toContain('art. 49'); expect(t).toContain('Falha do serviço');
    expect(t).toContain('legal@backfindr.com'); expect(t).not.toContain('conforme a legislação aplicável');
    expect(todos(SECOES_POLITICA)).toContain('Aceite do Boost');
    expect(VERSAO_TEXTOS_LEGAIS <= new Date().toISOString().slice(0, 10)).toBe(true);   // nunca data futura: no dia do merge, ajustar para a data real
    expect(VERSAO_AVISO_BOOST).toBe(`${VERSAO_TEXTOS_LEGAIS}:boost`);
  });
  it('as duas telas de compra: caixa nasce desmarcada, botão de pagar depende dela, e o aceite vai no corpo', () => {
    const comp = readFileSync('src/components/ui/BoostAviso.tsx', 'utf8');
    expect(comp).toContain('checked={aceito}');
    const obj = readFileSync('src/app/dashboard/objects/[id]/page.tsx', 'utf8'); const bil = readFileSync('src/app/dashboard/billing/page.tsx', 'utf8');
    for (const src of [obj, bil]) { expect(src).toContain('useState(false)'); expect(src).toMatch(/aceite_boost: \{ aceito: true, versao: VERSAO_AVISO_BOOST \}/); expect(src).toContain('<BoostAviso'); }
    expect(obj).toMatch(/disabled=\{!aceitouBoost \|\| boostLoading === escolhaBoost\}/); expect(bil).toMatch(/disabled=\{boostLoading === obj\.id \|\| \(aceiteAtivo && !aceitouBoost\)\}/);
    expect(obj).toMatch(/if \(aceiteAtivo\) \{ setEscolhaBoost\(type\); setAceitouBoost\(false\); return; \}\s+handleBoost\(type\);/);
  });
  it('flag desligada por padrão; migration 034 aditiva, reversível e fora de qualquer rotina automática', async () => {
    const { boostAceiteAtivo } = await import('@/lib/legal/aceiteBoost');
    expect(boostAceiteAtivo({})).toBe(false); expect(boostAceiteAtivo({ BOOST_ACEITE_ATIVO: 'true' })).toBe(false); expect(boostAceiteAtivo({ BOOST_ACEITE_ATIVO: '1' })).toBe(true);
    const m = readFileSync('src/db/migrations/034_boost_aceites.sql', 'utf8'); const sql = m.replace(/^--.*$/gm, '');
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS boost_aceites/); expect(sql).not.toMatch(/DROP|DELETE|UPDATE|TRUNCATE|ALTER/i); expect(m).toMatch(/--\s+DROP TABLE IF EXISTS boost_aceites/);
  });
});
