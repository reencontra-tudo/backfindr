// Marca dos avisos que o Backfindr abre sozinho a partir de cadastros de aparelhos (sem o achador ter escrito nada).
// Quem achou NÃO pode ver nem ser avisado dessa conversa até o dono aceitar: ver ou receber algo antes confirmaria que existe coincidência.
// O texto é fixo e não cita o identificador. Sem aspas simples (é usado como literal em SQL fixo).
export const TEXTO_AVISO_AUTOMATICO = 'Aviso gerado pelo Backfindr a partir de cadastros de aparelhos. Você decide se quer conversar.';

/** Verdadeiro quando a conversa é um aviso automático ainda NÃO aceito pelo dono: invisível e muda para quem achou. */
export const ocultaDoAchador = (c: { primeira_mensagem: string; aceita_em: string | null }): boolean =>
  c.primeira_mensagem === TEXTO_AVISO_AUTOMATICO && !c.aceita_em;

/** Mesma regra em SQL (alias `c`): linha que o achador NÃO pode enxergar. */
export const SQL_OCULTA_DO_ACHADOR = `(c.primeira_mensagem = '${TEXTO_AVISO_AUTOMATICO}' AND c.aceita_em IS NULL)`;
