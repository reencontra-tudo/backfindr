// Salvar o QR Code (PNG gerado no navegador) em qualquer aparelho, inclusive iPhone (Safari).
// Antes: link com `data:image/png;base64,...` + atributo `download`. O Safari do iPhone pergunta «Deseja baixar?» e o arquivo não aparece em Arquivos.
// Agora, nesta ordem (as ações dependem do aparelho; ver `escolherAcao`):
//   baixar        → PNG como Blob + URL.createObjectURL (URL revogada depois) + link com `download`;
//   compartilhar  → folha nativa de compartilhamento com o arquivo PNG (no iPhone: «Salvar imagem», «Salvar em Arquivos»);
//   tela          → a imagem aberta em tela cheia na própria página, com a instrução de toque longo. Nunca falha em silêncio.
// Tudo recebe o navegador por parâmetro (`AmbienteQr`) para ser testado sem DOM.

export type AcaoQr = 'compartilhar' | 'baixar' | 'tela';
export type ResultadoQr = 'compartilhado' | 'baixado' | 'tela' | 'cancelado';

export interface AmbienteQr {
  /** Constantes do navegador: Blob e URL.createObjectURL existem. */
  temBlob: boolean;
  /** navigator.canShare({ files: [png] }) é verdadeiro (a folha nativa aceita arquivo). */
  podeCompartilharArquivo: boolean;
  /** iPhone/iPad (Safari): onde o download por link com `download` não é confiável. */
  ios: boolean;
}

export interface DepsQr {
  ambiente: AmbienteQr;
  criarUrl(blob: Blob): string;
  revogarUrl(url: string): void;
  /** Cria e clica um link para a URL com o nome do arquivo. */
  clicarLink(url: string, nome: string): void;
  criarArquivo(blob: Blob, nome: string): unknown;
  /** navigator.share({ files, title }); rejeita com AbortError se a pessoa cancelar. */
  compartilhar(arquivo: unknown, titulo: string): Promise<void>;
  agendar(fn: () => void, ms: number): void;
}

export const TEXTO_TELA_CHEIA = 'Mantenha o dedo sobre a imagem e toque em Salvar nas Fotos.';

export function nomeArquivoQr(codigo: string): string {
  return `backfindr-qr-${codigo}.png`;
}

/** Converte `data:image/png;base64,...` em Blob. Lança erro se o formato não for esse. */
export function dataUrlParaBlob(dataUrl: string): Blob {
  const m = /^data:([^;,]+);base64,([\s\S]*)$/.exec(dataUrl);
  if (!m) throw new Error('Imagem do QR Code em formato inesperado');
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

/**
 * Ordem de tentativas para este aparelho.
 * - Em iPhone/iPad com compartilhamento de arquivo: compartilhar primeiro (o download por link não deixa o arquivo em Arquivos), depois baixar, depois a tela cheia.
 * - Nos demais: baixar primeiro, depois compartilhar, depois a tela cheia.
 * - Sem Blob nem compartilhamento: só a tela cheia.
 */
export function escolherAcao(a: AmbienteQr): AcaoQr[] {
  const lista: AcaoQr[] = [];
  if (a.ios && a.podeCompartilharArquivo) lista.push('compartilhar');
  if (a.temBlob) lista.push('baixar');
  if (!a.ios && a.podeCompartilharArquivo) lista.push('compartilhar');
  lista.push('tela');
  return lista;
}

/**
 * Salva o QR. Deve ser chamada DENTRO do toque da pessoa (o compartilhamento exige esse gesto): por isso
 * a primeira ação já roda de forma síncrona até o primeiro `await`.
 * Retorna o que aconteceu; 'tela' significa «mostre a tela cheia com a instrução».
 */
export async function salvarQr(dataUrl: string, codigo: string, titulo: string, d: DepsQr): Promise<ResultadoQr> {
  const nome = nomeArquivoQr(codigo);
  let blob: Blob;
  try { blob = dataUrlParaBlob(dataUrl); } catch { return 'tela'; }
  for (const acao of escolherAcao(d.ambiente)) {
    if (acao === 'tela') return 'tela';
    try {
      if (acao === 'compartilhar') {
        await d.compartilhar(d.criarArquivo(blob, nome), titulo);
        return 'compartilhado';
      }
      const url = d.criarUrl(blob);
      d.clicarLink(url, nome);
      d.agendar(() => d.revogarUrl(url), 30_000);
      return 'baixado';
    } catch (e) {
      // Quem fecha a folha de compartilhamento cancela de propósito: não é falha, não tenta outra coisa.
      if ((e as { name?: string })?.name === 'AbortError') return 'cancelado';
      // qualquer outra falha: tenta a próxima ação
    }
  }
  return 'tela';
}

/** Ambiente e ações reais do navegador (usado pelas telas; os testes passam objetos simulados). */
export function depsDoNavegador(): DepsQr {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const ua = nav?.userAgent ?? '';
  const ios = /iPad|iPhone|iPod/.test(ua) || (nav?.platform === 'MacIntel' && (nav?.maxTouchPoints ?? 0) > 1);
  const temBlob = typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';
  const testeArquivo = typeof File !== 'undefined' ? new File([new Uint8Array(1)], 'qr.png', { type: 'image/png' }) : null;
  const podeCompartilharArquivo = !!(nav && typeof nav.share === 'function' && typeof nav.canShare === 'function' && testeArquivo && nav.canShare({ files: [testeArquivo] }));
  return {
    ambiente: { temBlob, podeCompartilharArquivo, ios },
    criarUrl: (b) => URL.createObjectURL(b),
    revogarUrl: (u) => URL.revokeObjectURL(u),
    clicarLink: (url, nome) => {
      const a = document.createElement('a');
      a.href = url;
      a.download = nome;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
    criarArquivo: (b, nome) => new File([b], nome, { type: 'image/png' }),
    compartilhar: (arquivo, titulo) => nav!.share({ files: [arquivo as File], title: titulo }),
    agendar: (fn, ms) => { setTimeout(fn, ms); },
  };
}
