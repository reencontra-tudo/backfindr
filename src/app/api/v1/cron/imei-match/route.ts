export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { varrerImeisRecentes } from '@/lib/imei/varredura';

/**
 * Rota de Cron Job: marca disputas e abre os avisos por IMEI FORA do pedido de cadastro/edição (a resposta do cadastro não muda se há coincidência).
 * Agendamento: igual às demais rotas de cron (GET com `Authorization: Bearer <CRON_SECRET>`), a cada 15 minutos; NÃO está agendada: o Marcos agenda.
 * Sem IMEI_MATCH_ATIVO o aviso não abre (só as disputas são marcadas). Devolve só números.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try { return NextResponse.json({ ok: true, ...(await varrerImeisRecentes()) }); }
  catch (e) { console.error('[imei] varredura falhou:', (e as Error)?.name ?? 'erro'); return NextResponse.json({ error: 'Falha na varredura' }, { status: 500 }); }
}
