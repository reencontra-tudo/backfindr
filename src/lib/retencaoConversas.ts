// Retenção do conteúdo das conversas (política de privacidade): 12 meses após o encerramento; até 3 anos só quando houve denúncia ou disputa.
// A rotina NÃO apaga a linha da conversa: apaga as mensagens e troca o texto da primeira mensagem por um aviso fixo (anonimização do conteúdo).
// Só apaga com RETENCAO_CONVERSAS_ATIVO=1. Sem a chave, apenas CONTA (simulação) e devolve números, nunca texto.
import { query } from '@/lib/db';

export const TEXTO_CONTEUDO_REMOVIDO = 'Conteúdo removido pelo prazo de retenção.';
export const ANOS_GUARDA_DENUNCIA = 3;

export const retencaoAtiva = (env: NodeJS.ProcessEnv = process.env) => env.RETENCAO_CONVERSAS_ATIVO === '1';

// Conversas ENCERRADAS (nunca aguardando/aberta) cujo prazo venceu e cujo conteúdo ainda não foi removido.
// Comum: retencao_ate vencida. Denunciada ou em disputa: só depois de 3 anos do encerramento (ou da denúncia, o que for mais tarde).
const ELEGIVEIS = `
  estado IN ('encerrada','recusada','cancelada','arquivada')
  AND primeira_mensagem <> $1
  AND (
    (em_disputa IS NOT TRUE AND denunciada_em IS NULL AND retencao_ate IS NOT NULL AND retencao_ate < NOW())
    OR ((em_disputa IS TRUE OR denunciada_em IS NOT NULL)
        AND GREATEST(COALESCE(encerrada_em, criada_em), COALESCE(denunciada_em, criada_em)) + INTERVAL '${ANOS_GUARDA_DENUNCIA} years' < NOW())
  )`;

export async function aplicarRetencaoDeConversas(executar: boolean): Promise<{ executado: boolean; conversas: number; mensagens: number }> {
  const c = await query(`SELECT COUNT(*)::int AS n, COALESCE(SUM((SELECT COUNT(*) FROM mensagens_conversa m WHERE m.conversa_id = conversas.id)), 0)::int AS msgs FROM conversas WHERE ${ELEGIVEIS}`, [TEXTO_CONTEUDO_REMOVIDO]);
  const conversas = c.rows[0].n as number; const mensagens = c.rows[0].msgs as number;
  if (!executar || conversas === 0) return { executado: false, conversas, mensagens };
  await query(`DELETE FROM mensagens_conversa WHERE conversa_id IN (SELECT id FROM conversas WHERE ${ELEGIVEIS})`, [TEXTO_CONTEUDO_REMOVIDO]);
  await query(`UPDATE conversas SET primeira_mensagem = $1 WHERE ${ELEGIVEIS}`, [TEXTO_CONTEUDO_REMOVIDO]);
  return { executado: true, conversas, mensagens };
}
