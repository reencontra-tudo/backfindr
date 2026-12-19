// Texto e destino do chamado das páginas /furtos-e-roubos. O texto só descreve o que o fluxo /flow/protect realmente faz (ver relatório da entrega).
// Versão de texto de 19/12/2026 (aguarda aprovação do Cido). Decisão do Marcos de 19/12/2026: estas páginas NÃO usam números do Backfindr.
export const CTA_DESTINO = '/flow/protect?item=celular&ref=furtos-e-roubos';
export const CTA_TITULO = 'Cadastre seu celular antes de precisar';
export const CTA_TEXTO = 'Se acontecer algo, é só mudar o status e descrever a ocorrência.';
export const CTA_BOTAO = 'Cadastrar meu celular grátis';

/** Posição do botão na página (medida no evento furtos_roubos_cta_clique). */
export type PosicaoCta = 'abertura' | 'futuros' | 'fecho';

/** Linha abaixo de cada botão: SÓ o que está provado no código (relatório de 19/12/2026, Parte 1, itens 1 e 2).
 *  «Leva poucos minutos» NÃO entra: o tempo não foi medido (são 3 telas do fluxo + criação de conta + formulário do item). */
export const GARANTIAS = ['Cadastro gratuito', 'Sem cartão de crédito', 'Quem achar entra em contato sem ver seu número'] as const;
export const GARANTIA_SEPARADOR = ' · ';

export const PERGUNTA = 'Se o seu fosse o próximo, quem encontrasse saberia como te devolver?';

export const FUTUROS_TITULO = 'Os dois futuros';
export const FUTUROS_SUB = 'A diferença é o cadastro feito antes';
export const FUTURO_SEM = 'Seu celular pode aparecer num grupo de achados, numa delegacia ou na mão de um desconhecido — e ninguém sabe que é seu. Resta postar foto em grupo e torcer.';
export const FUTURO_COM = 'Você cadastra o celular, gera o QR Code e cola no aparelho. Se alguém o encontrar, lê o QR Code e entra em contato — sem ver o seu número. Não há garantia de resposta.';

export const COMO_FUNCIONA = [
  { titulo: 'Cadastre agora, antes de precisar.', texto: 'Gere o QR Code e cole no aparelho.' },
  { titulo: 'Se acontecer, mude o status do aparelho e descreva a ocorrência.', texto: '' },
  { titulo: 'O Backfindr compara a ocorrência com os achados cadastrados.', texto: 'Quem encontrar o aparelho também pode avisar você pelo QR Code.' },
] as const;

export const FECHO_TITULO = 'Não espere acontecer para descobrir que ninguém sabe como te devolver';
