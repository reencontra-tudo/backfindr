// Retenção do conteúdo das conversas (política de privacidade, seção 13): 12 meses após o encerramento.
// PRESERVAÇÃO: a rotina NUNCA apaga conversa com marca de preservação: denúncia (denunciada_em), disputa (em_disputa) ou disputa de IMEI aberta
// (imei_disputas.estado = 'aberta', ligada ao objeto da conversa). Essas conversas só voltam a ser elegíveis se a marca for retirada; o prazo adicional
// é decisão humana (política: «até 3 anos ou prazo adicional»). A rotina só CONTA quantas ficaram preservadas.
// A rotina NÃO apaga a linha da conversa: apaga as mensagens e troca o texto da primeira mensagem por um aviso fixo (anonimização do conteúdo).
// Só apaga com RETENCAO_CONVERSAS_ATIVO=1. Sem a chave, apenas CONTA (simulação) e devolve números, nunca texto. NÃO está agendada.
import { query } from '@/lib/db';

export const TEXTO_CONTEUDO_REMOVIDO = 'Conteúdo removido pelo prazo de retenção.';
export const ANOS_GUARDA_DENUNCIA = 3; // referência da política (guarda mínima de uma conversa denunciada); a rotina não apaga antes nem depois: preserva

export const retencaoAtiva = (env: NodeJS.ProcessEnv = process.env) => env.RETENCAO_CONVERSAS_ATIVO === '1';

const ENCERRADAS = `estado IN ('encerrada','recusada','cancelada','arquivada') AND primeira_mensagem <> $1`;

/** Marca de preservação da conversa. A parte de IMEI só entra se a tabela imei_disputas existir (migration 032). */
const preservada = (comImei: boolean) => `(
    em_disputa IS TRUE OR denunciada_em IS NOT NULL
    ${comImei ? `OR EXISTS (SELECT 1 FROM imei_disputas d WHERE d.estado = 'aberta' AND conversas.object_id IS NOT NULL AND conversas.object_id IN (d.object_id, d.outro_object_id))` : ''}
  )`;

export async function aplicarRetencaoDeConversas(executar: boolean): Promise<{ executado: boolean; conversas: number; mensagens: number; preservadas: number }> {
  const comImei = (await query(`SELECT to_regclass('public.imei_disputas') IS NOT NULL AS ok`)).rows[0]?.ok === true;
  const ELEGIVEIS = `${ENCERRADAS} AND NOT ${preservada(comImei)} AND retencao_ate IS NOT NULL AND retencao_ate < NOW()`;
  const VENCIDAS_PRESERVADAS = `${ENCERRADAS} AND ${preservada(comImei)} AND retencao_ate IS NOT NULL AND retencao_ate < NOW()`;
  const c = await query(`SELECT COUNT(*)::int AS n, COALESCE(SUM((SELECT COUNT(*) FROM mensagens_conversa m WHERE m.conversa_id = conversas.id)), 0)::int AS msgs FROM conversas WHERE ${ELEGIVEIS}`, [TEXTO_CONTEUDO_REMOVIDO]);
  const p = await query(`SELECT COUNT(*)::int AS n FROM conversas WHERE ${VENCIDAS_PRESERVADAS}`, [TEXTO_CONTEUDO_REMOVIDO]);
  const conversas = c.rows[0].n as number; const mensagens = c.rows[0].msgs as number; const preservadas = p.rows[0].n as number;
  if (!executar || conversas === 0) return { executado: false, conversas, mensagens, preservadas };
  await query(`DELETE FROM mensagens_conversa WHERE conversa_id IN (SELECT id FROM conversas WHERE ${ELEGIVEIS})`, [TEXTO_CONTEUDO_REMOVIDO]);
  await query(`UPDATE conversas SET primeira_mensagem = $1 WHERE ${ELEGIVEIS}`, [TEXTO_CONTEUDO_REMOVIDO]);
  return { executado: true, conversas, mensagens, preservadas };
}
