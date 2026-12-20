export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { aplicarRetencaoDeConversas, retencaoAtiva } from '@/lib/retencaoConversas';

/**
 * Rota de Cron Job: retenção do conteúdo das conversas (12 meses após encerrar; conversa com denúncia, disputa ou disputa de IMEI aberta nunca é apagada pela rotina).
 * Agendamento: igual às demais rotas de cron (GET com `Authorization: Bearer <CRON_SECRET>`); NÃO está agendada: o Marcos agenda quando decidir.
 * Sem RETENCAO_CONVERSAS_ATIVO=1 só simula (conta e devolve números). Nunca devolve texto de mensagem nem dado pessoal.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const r = await aplicarRetencaoDeConversas(retencaoAtiva());
    return NextResponse.json({ ativo: retencaoAtiva(), ...r });
  } catch (e) {
    console.error('[retencao-conversas] falhou:', (e as Error).name);
    return NextResponse.json({ error: 'Falha na rotina de retenção' }, { status: 500 });
  }
}
