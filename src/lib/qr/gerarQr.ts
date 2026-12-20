// QR Code gerado no nosso código (biblioteca `qrcode`, licença MIT), sem chamar serviço de terceiros.
// Antes (até 20/12/2026) o endereço de escaneamento do objeto era enviado a api.qrserver.com para gerar a imagem.
// Serve no servidor (cartaz) e no navegador (telas). O texto codificado é SEMPRE o endereço de escaneamento do objeto,
// o mesmo de antes: `${APP_URL}/scan/${código}`. Nada muda no código do objeto nem em QR já impressos.
import QRCode from 'qrcode';

export interface OpcoesQr {
  /** Lado da imagem em pixels. */
  tamanho: number;
  /** Cor dos módulos (hex sem #), como no parâmetro `color` do serviço antigo. */
  fg: string;
  /** Cor de fundo (hex sem #), como `bgcolor`. */
  bg: string;
  /** Margem em módulos (o serviço antigo usava pixels; 2 módulos equivalem à margem de antes nos tamanhos usados). */
  margem?: number;
}

/** Endereço de escaneamento do objeto: a ÚNICA fonte do texto que vai dentro do QR. */
export function enderecoEscaneamento(appUrl: string, codigo: string): string {
  return `${appUrl.replace(/\/+$/, '')}/scan/${codigo}`;
}

/** Cores permitidas: só hexadecimal de 6 dígitos (evita valor estranho chegando à biblioteca). */
function hex(v: string): string {
  if (!/^[0-9a-fA-F]{6}$/.test(v)) throw new Error('Cor de QR Code inválida');
  return `#${v}`;
}

/** PNG como data URL. Lança erro se não conseguir: quem chama decide; o cartaz NÃO pode sair sem QR em silêncio. */
export async function qrPngDataUrl(texto: string, o: OpcoesQr): Promise<string> {
  if (!texto) throw new Error('Texto do QR Code vazio');
  return QRCode.toDataURL(texto, {
    errorCorrectionLevel: 'L', // o padrão do serviço antigo
    margin: o.margem ?? 2,
    width: o.tamanho,
    color: { dark: hex(o.fg), light: hex(o.bg) },
  });
}

/**
 * Tema padrão das telas (tela de sucesso, «Baixar QR Code» e tema «Escuro» da tela de detalhes).
 * Até 20/12/2026 era teal sobre azul-escuro (módulos CLAROS em fundo escuro, o desenho invertido): leitores simples não o liam.
 * Agora é módulos azul-escuro sobre fundo azul-claro-esverdeado (contraste 17:1); o visual escuro/teal fica ao redor do QR, não nele.
 */
export const QR_TEMA_PADRAO = { fg: '0f172a', bg: 'f0fdfa' } as const;
