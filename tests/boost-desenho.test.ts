// Boost: desenho fiel ao código (20/12/2026). Chaves desligadas por padrão; trechos suspensos só voltam com a chave; Alerta de Área fora da venda;
// valor por dia calculado; frase do limite honesto. Banco e Mercado Pago SIMULADOS.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as C from '@/lib/boostCopy';
import { montarSecoesTermos, SECOES_TERMOS } from '@/lib/legal/termos';
import { textoAvisoBoost } from '@/lib/legal/avisoBoost';
import { valorDiaDoPlano, trintaMaisBaratoNaTela } from '@/components/ui/BoostAviso';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const OBJETO = '22222222-2222-4222-8222-222222222222';
const st = vi.hoisted(() => ({ calls: [] as { sql: string; params: unknown[] }[], preferencias: [] as unknown[] }));
vi.mock('@/lib/db', () => ({
  query: vi.fn(async (sql: string, params: unknown[] = []) => {
    st.calls.push({ sql, params });
    if (sql.includes('INSERT INTO boost_aceites')) return { rows: [{ id: 'aceite-1' }] };
    if (sql.includes("key = 'payments_enabled'")) return { rows: [{ value: 'true' }] };
    if (sql.includes('FROM payment_settings')) return { rows: [{ key: 'boost_price_7d', value: '10.00' }, { key: 'boost_price_30d', value: '24.00' }] };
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
beforeEach(() => { st.calls = []; st.preferencias = []; vi.stubEnv('MP_ACCESS_TOKEN', 'APP_USR-simulado'); });
afterEach(() => { vi.unstubAllEnvs(); });

const arquivos = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? arquivos(p) : /\.(ts|tsx)$/.test(n) ? [p] : []; });
const SRC = arquivos('src').filter((f) => !f.endsWith('src/lib/boostCopy.ts'));
const todos = (secs: { paragrafos?: string[]; itens?: string[] }[]) => secs.flatMap((s) => [...(s.paragrafos ?? []), ...(s.itens ?? [])]).join('\n');

describe('chaves: desligadas por padrão (ausente = desligada)', () => {
  it('as 3 chaves novas só ligam com «1»', () => {
    for (const f of [C.boostAlertaProximidadeAtivo, C.boostAlertaAreaVendaAtivo, C.boostExpiracaoAtivo]) { expect(f({})).toBe(false); expect(f({ X: '1' })).toBe(false); }
    expect(C.boostAlertaProximidadeAtivo({ BOOST_ALERTA_PROXIMIDADE_ATIVO: '1' })).toBe(true); expect(C.boostAlertaProximidadeAtivo({ BOOST_ALERTA_PROXIMIDADE_ATIVO: 'true' })).toBe(false);
    expect(C.boostAlertaAreaVendaAtivo({ BOOST_ALERTA_AREA_VENDA_ATIVO: '1' })).toBe(true); expect(C.boostExpiracaoAtivo({ BOOST_EXPIRACAO_ATIVO: '1' })).toBe(true);
  });
  it('FALHA se alguma chave estiver ligada por padrão no ambiente da suíte ou em arquivo de ambiente do repositório', () => {
    expect(C.boostAlertaProximidadeAtivo(process.env)).toBe(false); expect(C.boostAlertaAreaVendaAtivo(process.env)).toBe(false); expect(C.boostExpiracaoAtivo(process.env)).toBe(false);
    for (const f of ['.env', '.env.example', '.env.local', '.env.production', 'vercel.json', 'next.config.js']) {
      let t = ''; try { t = readFileSync(f, 'utf8'); } catch { continue; }
      expect(t, f).not.toMatch(/BOOST_ALERTA_(PROXIMIDADE|AREA_VENDA)_ATIVO\s*[=:]\s*["']?1/); expect(t, f).not.toMatch(/BOOST_EXPIRACAO_ATIVO\s*[=:]\s*["']?1/);
    }
  });
  it('a trava está escrita no comentário e em docs/', () => {
    const c = readFileSync('src/lib/boostCopy.ts', 'utf8'); expect(c).toContain('só pode ser ligada quando o envio por proximidade EXISTIR em produção'); expect(c).toContain('com prova');
    expect(readFileSync('docs/boost-desenho-e-trava.md', 'utf8')).toContain('BOOST_ALERTA_PROXIMIDADE_ATIVO');
  });
});

describe('trechos suspensos: guardados literais, invisíveis com a chave desligada, de volta com ela ligada', () => {
  it('os originais ficam SÓ em boostCopy.ts: nenhum outro arquivo de src/ os contém', () => {
    for (const [k, v] of Object.entries(C.TEXTOS_SUSPENSOS)) {
      expect(v.original.length, k).toBeGreaterThan(20);
      for (const f of SRC) expect(readFileSync(f, 'utf8').includes(v.original), `${k} em ${f}`).toBe(false);
    }
  });
  it('nenhuma tela, texto, assistente ou e-mail de Boost fora de boostCopy.ts promete proximidade, raio ou push', () => {
    const alvos = ['src/app/dashboard/billing/page.tsx', 'src/app/dashboard/objects/[id]/page.tsx', 'src/app/pricing/client.tsx', 'src/app/api/v1/assistant/chat/route.ts', 'src/app/api/v1/admin/boost-notifications/route.ts',
      'src/components/BoostRenewalSuggestion.tsx', 'src/app/checkout/success/client.tsx', 'src/lib/legal/termos.ts', 'src/lib/legal/politica.ts', 'src/components/ui/BoostAviso.tsx', 'src/lib/legal/avisoBoost.ts'];
    for (const f of alvos) expect(readFileSync(f, 'utf8'), f).not.toMatch(/usu[áa]rios pr[óo]ximos|pessoas pr[óo]ximas|raio de \d|notifica[çc][ãa]o push|\+ notifica[çc][ãa]o/);
  });
  it('desligada: Termos sem «alerta regional», assistente sem notificação/raio/Alerta de Área, descrições neutras', () => {
    const t = todos(SECOES_TERMOS); expect(t.toLowerCase()).not.toContain('alerta regional'); expect(t).toContain('por um período de 7 dias ou de 30 dias');
    const a = C.linhasBoostAssistente({}); expect(a).not.toMatch(/notifica|raio|Alerta de Área|próximos/); expect(a).toContain(C.FRASE_LIMITE_BOOST);
    expect(C.descBilling30d({})).toBe(C.TEXTO_EFEITO_BOOST(30)); expect(C.descBillingAlerta({})).not.toMatch(/push|próximos/);
  });
  it('ligada a chave de proximidade, os textos voltam EXATAMENTE como estavam', () => {
    const on = { BOOST_ALERTA_PROXIMIDADE_ATIVO: '1', BOOST_ALERTA_AREA_VENDA_ATIVO: '1' };
    expect(C.descBilling30d(on)).toBe('Destaque por 30 dias + notificação'); expect(C.descBillingAlerta(on)).toBe('Notificação push para usuários próximos');
    expect(C.descObjetoAlerta(on)).toBe('Aumenta o alerta para pessoas próximas'); expect(C.descPricingAlerta(on)).toBe('Amplia o alerta para pessoas próximas da região');
    const a = C.linhasBoostAssistente(on); expect(a).toContain('- Boost 30 dias (R$ 24,90): destaque por 30 dias + notificação para usuários próximos'); expect(a).toContain('- Alerta de Área (R$ 14,90): notificação push para usuários num raio de 5 km');
    expect(todos(montarSecoesTermos(on))).toContain('por um período de 7 dias, de 30 dias ou, no alerta regional, de 7 dias'); expect(todos(montarSecoesTermos(on)).toLowerCase()).toContain('alerta regional');
  });
});

describe('Alerta de Área fora da venda', () => {
  it('POST /api/v1/boost recusa type=alert (400, mensagem simples), sem preferência e sem aceite gravado; 7d e 30d seguem', async () => {
    const { POST } = await import('@/app/api/v1/boost/route');
    const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type: 'alert' })); expect(r.status).toBe(400);
    expect((await r.json()).detail).toBe('O Alerta de Área não está à venda no momento. Escolha o Boost de 7 ou de 30 dias.'); expect(st.preferencias).toHaveLength(0);
    for (const type of ['7d', '30d']) expect((await POST(post('/api/v1/boost', { object_id: OBJETO, type }))).status).toBe(200); expect(st.preferencias).toHaveLength(2);
  });
  it('com a venda ligada o alerta volta, com o mesmo preço e o mesmo aceite', async () => {
    vi.stubEnv('BOOST_ALERTA_AREA_VENDA_ATIVO', '1'); const { POST } = await import('@/app/api/v1/boost/route');
    expect((await POST(post('/api/v1/boost', { object_id: OBJETO, type: 'alert' }))).status).toBe(200); expect(st.preferencias).toHaveLength(1);
  });
  it('checkout/mercadopago recusa alert_area desligada; liga junto com a chave', async () => {
    const { POST } = await import('@/app/api/v1/checkout/mercadopago/route');
    const corpo = { type: 'boost', boost_type: 'alert_area', object_id: OBJETO };
    expect((await POST(post('/api/v1/checkout/mercadopago', corpo))).status).toBe(400); expect(st.preferencias).toHaveLength(0);
    expect((await POST(post('/api/v1/checkout/mercadopago', { ...corpo, boost_type: 'boost_7' }))).status).toBe(200);
    vi.stubEnv('BOOST_ALERTA_AREA_VENDA_ATIVO', '1'); expect((await POST(post('/api/v1/checkout/mercadopago', corpo))).status).toBe(200);
  });
  it('o webhook CONTINUA processando alert_area (nenhuma leitura da chave nele) e as 3 telas só listam o alerta com a venda ligada', () => {
    const w = readFileSync('src/app/api/v1/webhooks/mercadopago/route.ts', 'utf8'); expect(w).not.toMatch(/boostAlertaAreaVenda|BOOST_ALERTA/); expect(w).toContain('metadata.boost_type');
    for (const f of ['src/app/dashboard/billing/page.tsx', 'src/app/dashboard/objects/[id]/page.tsx', 'src/app/pricing/client.tsx']) expect(readFileSync(f, 'utf8'), f).toMatch(/alertaVenda \?/);
    const b = readFileSync('src/app/api/v1/boost/route.ts', 'utf8'); expect(b).toContain("'alert': { title: 'Alerta de Área'"); expect(readFileSync('src/lib/boostPrecos.ts', 'utf8')).toContain("'alert': 14.90");
  });
  it('/api/v1/boost/config devolve as 3 chaves desligadas e os preços lidos de payment_settings', async () => {
    const { GET } = await import('@/app/api/v1/boost/config/route'); const j = await (await GET()).json(); const d = j.data ?? j;
    expect(d.aceite).toBe(false); expect(d.alerta_venda).toBe(false); expect(d.alerta_proximidade).toBe(false); expect(d.precos).toMatchObject({ '7d': 10, '30d': 24 });
  });
});

describe('valor por dia (calculado) e limite honesto', () => {
  it('calcula a partir dos preços recebidos; muda quando os preços mudam; destaca o 30 dias só se de fato for mais barato', () => {
    const p = { '7d': 9.9, '30d': 24.9, alert: 14.9 };
    expect(valorDiaDoPlano(p, '7d')).toBe('R$ 1,41 por dia'); expect(valorDiaDoPlano(p, '30d')).toBe('R$ 0,83 por dia'); expect(trintaMaisBaratoNaTela(p)).toBe(true);
    const q = { '7d': 7, '30d': 60, alert: 7 }; expect(valorDiaDoPlano(q, '7d')).toBe('R$ 1,00 por dia'); expect(valorDiaDoPlano(q, '30d')).toBe('R$ 2,00 por dia'); expect(trintaMaisBaratoNaTela(q)).toBe(false);
    expect(valorDiaDoPlano(null, '7d')).toBeNull(); expect(trintaMaisBaratoNaTela(null)).toBe(false);
  });
  it('nenhum valor por dia fixo no código', () => { for (const f of SRC) expect(readFileSync(f, 'utf8'), f).not.toMatch(/R\$\s?\d+,\d{2} por dia/); });
  it('a frase do limite está no aviso, nos Termos, no assistente, no /pricing e nos e-mails; sem «proporcional»', () => {
    const F = 'O Boost aumenta a visibilidade do seu registro, mas não garante que o objeto seja encontrado.'; expect(C.FRASE_LIMITE_BOOST).toBe(F);
    for (const p of ['7d', '30d', 'alert'] as const) expect(textoAvisoBoost(p)).toContain(F);
    expect(todos(SECOES_TERMOS)).toContain(F); expect(C.linhasBoostAssistente({})).toContain(F); expect(readFileSync('src/app/pricing/client.tsx', 'utf8')).toContain('FRASE_LIMITE_BOOST');
    expect(readFileSync('src/app/api/v1/admin/boost-notifications/route.ts', 'utf8').split(F).length - 1).toBe(4);
    for (const f of ['src/app/dashboard/billing/page.tsx', 'src/app/dashboard/objects/[id]/page.tsx', 'src/app/pricing/client.tsx', 'src/app/api/v1/assistant/chat/route.ts', 'src/app/api/v1/admin/boost-notifications/route.ts', 'src/lib/boostCopy.ts', 'src/lib/legal/avisoBoost.ts', 'src/lib/legal/termos.ts', 'src/lib/legal/politica.ts', 'src/components/ui/BoostAviso.tsx']) expect(readFileSync(f, 'utf8').toLowerCase(), f).not.toContain('proporcional');
  });
  it('o efeito descrito é o que o código faz: página inicial, feed, listas e mapa (cada um confere a validade)', () => {
    expect(C.TEXTO_EFEITO_BOOST(7)).toBe('Seu registro aparece primeiro na página inicial, no feed, nas listas e no mapa por 7 dias');
    expect(readFileSync('src/app/HomeClient.tsx', 'utf8')).toContain('boosted.length <= n ? boosted'); expect(readFileSync('src/lib/feed/query.ts', 'utf8')).toContain('boost_expires_at > NOW()');
    expect(readFileSync('src/app/api/v1/objects/public/route.ts', 'utf8')).toContain('boost_expires_at > NOW()'); expect(readFileSync('src/app/api/v1/objects/public/route.ts', 'utf8')).toContain('new Date(row.boost_expires_at as string).getTime() > Date.now()'); expect(readFileSync('src/app/api/v1/objects/map/route.ts', 'utf8')).toContain('boost_expires_at > NOW()');
  });
});

describe('compras antigas e datas', () => {
  it('o PR não altera boosts, aceites nem dados existentes: nenhum UPDATE/DELETE em boosts fora da função de encerramento (desligada)', () => {
    const quem = SRC.filter((f) => /(UPDATE|DELETE FROM)\s+boosts\b/i.test(readFileSync(f, 'utf8')));
    expect(quem.map((f) => f.replace(/\\/g, '/'))).toEqual(['src/lib/boostExpiracao.ts']);
    expect(SRC.filter((f) => /(UPDATE|DELETE FROM)\s+boost_aceites\b/i.test(readFileSync(f, 'utf8'))).map((f) => f.replace(/\\/g, '/'))).toEqual(['src/lib/legal/aceiteBoost.ts']);
    expect(readFileSync('src/lib/legal/aceiteBoost.ts', 'utf8').match(/UPDATE boost_aceites SET preference_id/g)).toHaveLength(1);
    expect(readFileSync('src/db/migrations/034_boost_aceites.sql', 'utf8').replace(/^--.*$/gm, '')).not.toMatch(/boosts|UPDATE|DELETE|DROP|ALTER/i);
  });
});

describe('renovação do Boost: o tipo gravado no banco vira o plano que a rota aceita', () => {
  it('boost_7 e boost_30 (e os de modo teste) mapeiam; desconhecido não', async () => {
    const { planoDoTipoGravado } = await import('@/lib/legal/avisoBoost');
    expect(['boost_7', 'boost_30', '7d', '30d'].map((t) => planoDoTipoGravado(t))).toEqual(['7d', '30d', '7d', '30d']);
    expect(planoDoTipoGravado('xyz')).toBeNull(); expect(planoDoTipoGravado(undefined)).toBeNull();
  });
  it('Alerta de Área fora da venda: alert_area e alert renovam como 7d; com a venda ligada, como alert', async () => {
    const { planoDoTipoGravado } = await import('@/lib/legal/avisoBoost');
    for (const t of ['alert_area', 'alert']) { expect(planoDoTipoGravado(t)).toBe('7d'); expect(planoDoTipoGravado(t, false)).toBe('7d'); expect(planoDoTipoGravado(t, true)).toBe('alert'); }
    expect(planoDoTipoGravado('boost_30', true)).toBe('30d');
  });
  it('o único caminho de renovação (BoostRenewalSuggestion) passa por iniciarBoost → aviso e caixa; a tela passa a venda do alerta ao mapeamento', () => {
    const pg = readFileSync('src/app/dashboard/objects/[id]/page.tsx', 'utf8');
    expect(pg).toContain('planoDoTipoGravado(activeBoost.type, boostCfg.alertaVenda)'); expect(pg).toMatch(/if \(plano\) iniciarBoost\(plano\)/);
    expect(pg).toMatch(/if \(aceiteAtivo\) \{ setEscolhaBoost\(type\); setAceitouBoost\(false\); return; \}/);
    expect(pg).toMatch(/if \(aceiteAtivo && !aceitouBoost\) \{ toast\.error/);
    expect(readFileSync('src/components/BoostRenewalSuggestion.tsx', 'utf8')).not.toMatch(/fetch\(|api\/v1\/boost|checkout/);   // só chama onRenew
    expect(pg.match(/fetch\('\/api\/v1\/boost'/g)).toHaveLength(1);                                                           // um só POST de compra na tela
    expect(pg).toContain('id="boost"');                                                                                          // os links #boost do e-mail, da página de sucesso e do cartão de atividade chegam ao cartão
  });
  it('com BOOST_ACEITE_ATIVO=1, renovar (tipos já mapeados) exige aceite no servidor e grava em boost_aceites com o plano certo', async () => {
    vi.stubEnv('BOOST_ACEITE_ATIVO', '1'); const { POST } = await import('@/app/api/v1/boost/route'); const { VERSAO_AVISO_BOOST } = await import('@/lib/legal/avisoBoost');
    expect((await POST(post('/api/v1/boost', { object_id: OBJETO, type: '30d' }))).status).toBe(400); expect(st.preferencias).toHaveLength(0);
    expect((await POST(post('/api/v1/boost', { object_id: OBJETO, type: 'boost_30', aceite_boost: { aceito: true, versao: VERSAO_AVISO_BOOST } }))).status).toBe(400);   // o tipo cru do banco NUNCA chega: a tela converte antes
    expect((await POST(post('/api/v1/boost', { object_id: OBJETO, type: '7d', aceite_boost: { aceito: true, versao: VERSAO_AVISO_BOOST } }))).status).toBe(200);   // alert_area antigo renovado como 7d
    const ins = st.calls.filter((c) => c.sql.includes('INSERT INTO boost_aceites')); expect(ins).toHaveLength(1); expect(ins[0].params).toEqual([USUARIO, OBJETO, '7d', 7, VERSAO_AVISO_BOOST]);
  });
});

describe('Boost vencido não aparece como ativo; financeiro e e-mails', () => {
  it('GET /api/v1/boost só devolve Boost não vencido (antes um vencido ainda «ativo» aparecia como ativo e travava a compra)', () => {
    expect(readFileSync('src/app/api/v1/boost/route.ts', 'utf8')).toContain("status = 'active' AND (expires_at IS NULL OR expires_at > NOW())");
  });
  it('a receita do financeiro conta compras pagas «active» e «expired» (o encerramento não pode reduzir a receita)', () => {
    expect(readFileSync('src/app/api/v1/admin/financeiro/route.ts', 'utf8')).toMatch(/FROM boosts\s+WHERE status IN \('active', 'expired'\)/);
  });
  it('nada lê boosts.active; o e-mail do dia 30 não promete QR permanente; o link do e-mail chega ao cartão do Boost', () => {
    for (const f of SRC) expect(readFileSync(f, 'utf8'), f).not.toMatch(/\bb\.active\b|boosts\.active/);
    const m = readFileSync('src/app/api/v1/admin/boost-notifications/route.ts', 'utf8'); expect(m).not.toMatch(/QR Code é permanente|recebe o aviso/); expect(m.split(C.FRASE_LIMITE_BOOST).length - 1).toBe(4);
    expect(readFileSync('src/app/api/v1/emails/boost-expiration/route.ts', 'utf8')).toContain('?action=renew-boost#boost');
  });
});
