import { NextRequest, NextResponse } from 'next/server';
import { MercadoPagoConfig, Preference } from 'mercadopago';
import { query } from '@/lib/db';
import { verifyToken, extractTokenFromHeader } from '@/lib/jwt';
import { successResponse, errorResponse, internalErrorResponse } from '@/lib/response';
import { APP_URL } from '@/lib/constants';
import { ocorrenciaForaDoBrasil, MSG_BOOST_FORA_DO_BRASIL } from '@/lib/regiaoBoost';
import { boostPermitidoParaStatus, MSG_BOOST_STATUS_INVALIDO, CODIGO_BOOST_STATUS_INVALIDO } from '@/lib/boostStatus';
import { getBoostPrices } from '@/lib/boostPrecos';
import { boostAlertaAreaVendaAtivo } from '@/lib/boostCopy';
import { exigirAceiteBoost, vincularPreferenciaAoAceite } from '@/lib/legal/aceiteBoost';

export const dynamic = 'force-dynamic';

export const MSG_ALERTA_FORA_DA_VENDA = 'O Alerta de Área não está à venda no momento. Escolha o Boost de 7 ou de 30 dias.';

// Falha segura (07/12/2026): sem uma resposta clara da configuração de pagamentos, nada é ativado nem cobrado.
const MSG_PAGAMENTO_NAO_CONFIRMADO = 'Não foi possível confirmar o pagamento agora. Nada foi ativado nem cobrado. Tente novamente em alguns minutos.';

const BOOST_META: Record<string, { title: string; days: number; boost_type: string }> = {
  '7d':    { title: 'Boost 7 dias',   days: 7,  boost_type: 'boost_7' },
  '30d':   { title: 'Boost 30 dias',  days: 30, boost_type: 'boost_30' },
  'alert': { title: 'Alerta de Área', days: 7,  boost_type: 'alert_area' },
};

// GET /api/v1/boost?object_id=xxx — status do boost de um objeto
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization');
    const token = extractTokenFromHeader(authHeader);
    if (!token) return errorResponse('Unauthorized', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('Invalid token', 401);

    const objectId = req.nextUrl.searchParams.get('object_id');
    if (!objectId) return errorResponse('object_id required', 400);

    const [boostResult, pricesResult] = await Promise.all([
      query(
        `SELECT id, type, status, starts_at, expires_at, amount_paid
         FROM boosts
         WHERE object_id = $1 AND user_id = $2 AND status = 'active' AND (expires_at IS NULL OR expires_at > NOW())
         ORDER BY expires_at DESC LIMIT 1`,
        [objectId, payload.sub]
      ),
      getBoostPrices(),
    ]);

    return successResponse({
      active_boost: boostResult.rows[0] || null,
      prices: pricesResult,
    });
  } catch (error) {
    return internalErrorResponse(error);
  }
}

// POST /api/v1/boost — criar boost (modo teste, só com payments_enabled = 'false' gravado: aprova sem cobrança)
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization');
    const token = extractTokenFromHeader(authHeader);
    if (!token) return errorResponse('Unauthorized', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('Invalid token', 401);

    const body = await req.json();
    const { object_id, type } = body; // type: '7d' | '30d' | 'alert'

    if (!object_id || !type) return errorResponse('object_id e type são obrigatórios', 400);
    if (!['7d', '30d', 'alert'].includes(type)) return errorResponse('type inválido', 400);
    // Alerta de Área fora da venda (decisão de 20/12/2026) até existir o envio por proximidade: BOOST_ALERTA_AREA_VENDA_ATIVO. Preço e aceite do plano ficam intactos.
    if (type === 'alert' && !boostAlertaAreaVendaAtivo()) return errorResponse(MSG_ALERTA_FORA_DA_VENDA, 400);

    // Verificar se o objeto pertence ao usuário
    const objResult = await query(
      `SELECT id, title, status, latitude, longitude, location FROM objects WHERE id = $1 AND user_id = $2`,
      [object_id, payload.sub]
    );
    if (objResult.rows.length === 0) return errorResponse('Objeto não encontrado', 404);

    // Ocorrência comprovadamente fora do Brasil: sem Boost (nem cobrança, nem ativação de teste).
    if (ocorrenciaForaDoBrasil(objResult.rows[0])) return errorResponse(MSG_BOOST_FORA_DO_BRASIL, 403);

    // Boost só para perdido e roubado (decisão de 20/12/2026): protegido, achado e os demais status são recusados ANTES de qualquer cobrança, linha em `boosts` ou preferência de pagamento.
    if (!boostPermitidoParaStatus(objResult.rows[0].status)) return NextResponse.json({ detail: MSG_BOOST_STATUS_INVALIDO, codigo: CODIGO_BOOST_STATUS_INVALIDO }, { status: 403 });

    const prices = await getBoostPrices();
    const amount = prices[type];

    // Configuração de pagamentos: só 'true' (cobrar) ou 'false' (modo teste) são respostas válidas.
    // Erro de leitura, linha ausente ou outro valor NÃO ativam o Boost.
    let configuracao: unknown;
    try {
      const settingResult = await query(
        `SELECT value FROM payment_settings WHERE key = 'payments_enabled'`
      );
      configuracao = settingResult.rows[0]?.value;
    } catch (e) {
      console.error('[boost] não foi possível ler payments_enabled; nada ativado', e instanceof Error ? e.message : 'erro');
      return errorResponse(MSG_PAGAMENTO_NAO_CONFIRMADO, 503);
    }
    if (configuracao !== 'true' && configuracao !== 'false') {
      console.error('[boost] payments_enabled ausente ou inválido; nada ativado');
      return errorResponse(MSG_PAGAMENTO_NAO_CONFIRMADO, 503);
    }
    const paymentsEnabled = configuracao === 'true';

    const meta = BOOST_META[type];

    if (!paymentsEnabled) {
      // Modo teste: aprovar automaticamente sem cobrança
      const expiresAt = new Date(Date.now() + meta.days * 24 * 60 * 60 * 1000);

      const boostResult = await query(
        `INSERT INTO boosts (object_id, user_id, type, status, amount_paid, provider, starts_at, expires_at)
         VALUES ($1, $2, $3, 'active', $4, 'test', NOW(), $5)
         RETURNING id, type, status, starts_at, expires_at`,
        [object_id, payload.sub, type, amount, expiresAt]
      );

      // Atualizar objeto como boosted
      await query(
        `UPDATE objects SET is_boosted = true, boost_expires_at = $1 WHERE id = $2`,
        [expiresAt, object_id]
      );

      return successResponse({
        boost: boostResult.rows[0],
        test_mode: true,
        message: 'Boost ativado em modo de teste (sem cobrança)',
      });
    }

    // Modo produção: criar preferência no Mercado Pago
    const mpToken = process.env.MP_ACCESS_TOKEN;
    if (!mpToken) {
      return errorResponse('Pagamento não configurado', 503);
    }

    // Aceite do aviso de «sem reembolso» (BOOST_ACEITE_ATIVO): sem aceite, ou sem conseguir gravá-lo, NÃO se cria a preferência de pagamento.
    const aceite = await exigirAceiteBoost({ userId: String(payload.sub), objectId: String(object_id), plano: type, corpo: body });
    if (!aceite.ok) return NextResponse.json({ detail: aceite.mensagem, codigo: aceite.codigo }, { status: aceite.status });

    const appUrl = APP_URL;
    const mpClient = new MercadoPagoConfig({ accessToken: mpToken });
    const preference = new Preference(mpClient);

    const mpResponse = await preference.create({
      body: {
        items: [{
          id: `boost_${meta.boost_type}`,
          title: meta.title,
          description: `${meta.title} para "${objResult.rows[0].title}" — visibilidade por ${meta.days} dias`,
          quantity: 1,
          unit_price: amount,
          currency_id: 'BRL',
        }],
        metadata: {
          type: 'boost',
          boost_type: meta.boost_type,
          object_id: String(object_id),
          user_id: String(payload.sub),
          days: String(meta.days),
        },
        back_urls: {
          success: `${appUrl}/checkout/success?type=boost&ref=${meta.boost_type}&object_id=${object_id}`,
          failure: `${appUrl}/checkout/failure`,
          pending: `${appUrl}/checkout/pending`,
        },
        auto_return: 'approved',
        notification_url: `${appUrl}/api/v1/webhooks/mercadopago`,
        statement_descriptor: 'BACKFINDR',
        payment_methods: {
          excluded_payment_types: [],
          installments: 1,
        },
      },
    });

    await vincularPreferenciaAoAceite(aceite.aceiteId, mpResponse.id);

    const isSandbox = mpToken.startsWith('TEST-');
    const checkoutUrl = isSandbox ? mpResponse.sandbox_init_point : mpResponse.init_point;

    return successResponse({
      checkout_url: checkoutUrl,
      preference_id: mpResponse.id,
      amount,
      test_mode: false,
    });
  } catch (error) {
    return internalErrorResponse(error);
  }
}
