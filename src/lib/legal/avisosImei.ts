// Aviso junto ao campo de IMEI (cadastro e edição). Dois textos, porque as bases legais são diferentes (política, seção 12):
//   proprietário (aparelho seu): consentimento, que se retira removendo o IMEI;
//   achado (aparelho que você achou): legítimo interesse em tentar identificar o dono, com aviso próprio.
// A versão registrada junto ao IMEI (quando o registro de aceite estiver ligado) é VERSAO_TEXTOS_LEGAIS + o tipo do aviso.
import { VERSAO_TEXTOS_LEGAIS } from './versao';

export const AVISO_IMEI_PROPRIETARIO =
  'IMEI — preenchimento opcional. Ao informar o IMEI do seu aparelho, você autoriza o Backfindr a usá-lo para identificar possíveis correspondências com outros registros e enviar avisos que possam ajudar na recuperação do objeto. O IMEI é guardado cifrado e não é divulgado a outros usuários. Você pode retirar a autorização a qualquer momento removendo o IMEI do cadastro.';

export const AVISO_IMEI_ACHADO =
  'IMEI do aparelho achado — preenchimento opcional. O Backfindr usa o IMEI apenas para tentar identificar o dono do aparelho e avisá-lo. Ele não é exibido a ninguém, é guardado cifrado e você pode removê-lo do cadastro a qualquer momento. Esse uso se baseia no legítimo interesse em devolver o aparelho ao dono.';

export type TipoAvisoImei = 'proprietario' | 'achado';
export const tipoAvisoImei = (status?: string): TipoAvisoImei => (status === 'found' ? 'achado' : 'proprietario');
export const versaoAvisoImei = (status?: string): string => `${VERSAO_TEXTOS_LEGAIS}:${tipoAvisoImei(status)}`;
