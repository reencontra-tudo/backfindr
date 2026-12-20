// Texto e destino do chamado das páginas /furtos-e-roubos. O texto só descreve o que o fluxo /flow/protect realmente faz (ver relatório da entrega).
// Versão de texto de 19/12/2026 (aguarda aprovação do Cido). Decisão do Marcos de 19/12/2026: estas páginas NÃO usam números do Backfindr.
export const CTA_DESTINO = '/flow/protect?item=celular&ref=furtos-e-roubos';
export const CTA_TITULO = 'Cadastre seu celular antes de precisar';
export const CTA_TEXTO = 'Se acontecer algo, é só mudar o status e descrever a ocorrência.';
export const CTA_BOTAO = 'Cadastrar meu celular grátis';

/** Posição do botão na página (medida no evento furtos_roubos_cta_clique). */
export type PosicaoCta = 'abertura' | 'futuros' | 'fecho';

/** Linha abaixo de cada botão: SÓ o que está provado no código (relatório de 19/12/2026, Parte 1, itens 1 e 2).
 *  «Leva poucos minutos» NÃO entra: o tempo não foi medido (são 3 telas do fluxo + criação de conta + formulário do item).
 *  «Quem achar entra em contato sem ver seu número» SAIU na versão 3 (19/12/2026): nenhum texto promete contato protegido (Q-32) e quem achou precisa criar conta. */
export const GARANTIAS = ['Cadastro gratuito', 'Sem cartão de crédito'] as const;
export const GARANTIA_SEPARADOR = ' · ';

export const PERGUNTA = 'Se o seu fosse o próximo, quem encontrasse saberia como te devolver?';

export const FUTUROS_TITULO = 'Os dois futuros';
export const FUTUROS_SUB = 'A diferença é o cadastro feito antes';
export const FUTURO_SEM = 'Seu celular pode aparecer num grupo de achados, numa delegacia ou na mão de um desconhecido — e ninguém sabe que é seu. Resta postar foto em grupo e torcer.';

// ─────────────── DUAS VERSÕES DO TEXTO (versão 3, 19/12/2026) ───────────────
// ATUAL: o que o produto faz HOJE (QR Code + área de mensagens). IMEI: só aparece quando o aviso por IMEI está ligado (ver imeiFlag.ts).
// A troca é automática: as duas versões são decididas na renderização pela chave IMEI_MATCH_ATIVO. Nenhuma das duas promete resposta nem contato protegido.
export const FUTURO_COM_ATUAL = 'Você cadastra o celular, gera o QR Code e cola no aparelho ou na capa. Se alguém o encontrar e ler o QR Code, pode avisar você depois de criar uma conta no Backfindr. Você decide se aceita a conversa. Não há garantia de resposta.';
export const FUTURO_COM_IMEI = 'Você cadastra o celular, informa o IMEI e cola o QR Code no aparelho ou na capa. Se alguém cadastrar como achado um aparelho com o mesmo IMEI, ou ler o QR Code e avisar, você é avisado e decide se aceita a conversa. O IMEI não aparece para ninguém. Não há garantia de resposta.';

export const COMO_FUNCIONA_ATUAL = [
  { titulo: 'Cadastre agora, antes de precisar.', texto: 'Gere o QR Code e cole no aparelho ou na capa.' },
  { titulo: 'Se acontecer, mude o status do aparelho e descreva a ocorrência.', texto: '' },
  { titulo: 'O Backfindr compara a ocorrência com os achados cadastrados.', texto: 'Quem encontrar o aparelho pode avisar você: lê o QR Code, cria uma conta e envia o aviso. Você decide se aceita a conversa.' },
] as const;
export const COMO_FUNCIONA_IMEI = [
  { titulo: 'Cadastre agora, antes de precisar.', texto: 'Informe o IMEI do aparelho (opcional; disque *#06# ou veja a caixa ou a nota fiscal) e gere o QR Code para colar nele. O IMEI fica guardado cifrado e só você o vê.' },
  { titulo: 'Se acontecer, mude o status do aparelho e descreva a ocorrência.', texto: '' },
  { titulo: 'O Backfindr compara a ocorrência com os achados cadastrados.', texto: 'Se alguém cadastrar como achado um aparelho com o mesmo IMEI, você é avisado, sem que o IMEI seja mostrado a ninguém. Quem lê o QR Code também pode avisar você, depois de criar uma conta. Você decide se aceita a conversa.' },
] as const;

export const futuroCom = (imei: boolean): string => (imei ? FUTURO_COM_IMEI : FUTURO_COM_ATUAL);
export const comoFunciona = (imei: boolean) => (imei ? COMO_FUNCIONA_IMEI : COMO_FUNCIONA_ATUAL);

export const FECHO_TITULO = 'Não espere acontecer para descobrir que ninguém sabe como te devolver';
