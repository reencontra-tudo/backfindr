// Preços do Boost lidos de payment_settings (movido de boost/route.ts sem mudar o comportamento). Usado pela rota de compra e pela configuração das telas.
import { query } from '@/lib/db';

// Preços padrão caso payment_settings não exista
export const DEFAULT_PRICES: Record<string, number> = {
  '7d':    9.90,
  '30d':   24.90,
  'alert': 14.90,
};

export async function getBoostPrices(): Promise<Record<string, number>> {
  try {
    const result = await query(
      `SELECT key, value FROM payment_settings WHERE key IN ('boost_price_7d','boost_price_30d','boost_alert_price')`
    );
    const prices = { ...DEFAULT_PRICES };
    for (const row of result.rows) {
      if (row.key === 'boost_price_7d')    prices['7d']    = parseFloat(row.value) || DEFAULT_PRICES['7d'];
      if (row.key === 'boost_price_30d')   prices['30d']   = parseFloat(row.value) || DEFAULT_PRICES['30d'];
      if (row.key === 'boost_alert_price') prices['alert'] = parseFloat(row.value) || DEFAULT_PRICES['alert'];
    }
    return prices;
  } catch {
    return DEFAULT_PRICES;
  }
}
