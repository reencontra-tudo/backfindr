// Conteúdo e regras públicas de cada categoria de /furtos-e-roubos. Cada categoria tem o seu bloco (fonte, texto do método, bloco prático).
// Só «celular» existe por enquanto. Outra categoria (ex.: veículo) entra aqui + dados.ts, sem alterar o que já existe.
import { DEFAULT_APP_URL } from '@/lib/constants';

export interface FonteOficial { rotulo: string; url: string; verificadoEm: string }
export interface PassoPratico { titulo: string; texto: string; fonte: FonteOficial }

export interface CategoriaConteudo {
  slug: string;
  /** «Celulares furtados e roubados em {lugar}» */
  tituloDoLugar: (nome: string, ehEstado: boolean) => string;
  /** frase curta usada no cartão e no texto para colar */
  objetoPlural: string;
  objetoSingular: string;
  fonteNome: string;
  fonteUrl: string;
  /** Texto «Como contamos» VERBATIM do pacote (regras-de-contagem-e-metodo.md, v5). `{periodo}` = período do agregado. */
  comoContamos: string[];
  passosPraticos: PassoPratico[];
  /** Aprovação do texto prático pelo Cido: enquanto for false, a página mostra a marca de pendência (só no piloto). */
  textoPraticoAprovado: boolean;
}

const delegacia: FonteOficial = {
  rotulo: 'Delegacia Digital (Polícia Civil de São Paulo)',
  url: 'https://delegaciadigital.policia-civil.sp.gov.br/pagina-inicial',
  verificadoEm: '19/12/2026',
};
const anatel: FonteOficial = {
  rotulo: 'Anatel — Celular roubado, furtado ou extraviado',
  url: 'https://www.gov.br/anatel/pt-br/assuntos/celular-legal/celular-roubado',
  verificadoEm: '19/12/2026',
};

export const CELULAR: CategoriaConteudo = {
  slug: 'celular',
  tituloDoLugar: (nome, ehEstado) => `Celulares furtados e roubados ${ehEstado ? 'no' : 'em'} ${nome}`,
  objetoPlural: 'celulares',
  objetoSingular: 'celular',
  fonteNome: 'SSP-SP (dado público)',
  fonteUrl: 'https://geo.ssp.sp.gov.br/assets/estatistica/transparencia/baseDados/celularesSub/CelularesSubtraidos_2026.xlsx',
  comoContamos: [
    'Os números desta página vêm da base pública de celulares subtraídos da Secretaria da Segurança Pública de São Paulo (SSP-SP), com registros de {periodo}.',
    'Contamos boletins de ocorrência, não linhas da planilha: cada BO entra uma única vez, mesmo quando tem mais de um aparelho registrado. O número principal é o total de boletins de furto e roubo de celular; perda ou extravio não entra nessa conta. Furto e roubo aparecem separados, porque são situações diferentes. Como um mesmo boletim pode registrar os dois tipos, a soma de furtos e roubos pode passar o total por uma diferença pequena — o total de boletins é o número que vale.',
    'O bairro e o município são os do local onde o fato aconteceu. Não publicamos endereço exato nem dados pessoais.',
    'Três avisos honestos: a SSP-SP informa que essa base é bruta e não constitui estatística oficial; nem todo furto ou roubo vira boletim, então os números são um piso, não o total real; e a base é atualizada com defasagem — aqui não é tempo real.',
    'Esta página mostra quantos celulares foram furtados e roubados em cada lugar. Ela não identifica nenhum aparelho específico.',
  ],
  // Cada passo vem de página oficial lida em 19/12/2026 (ver docs/furtos-e-roubos/FONTES-DO-BLOCO-PRATICO.md). O que não foi verificado ficou de fora.
  passosPraticos: [
    {
      titulo: 'Registre o boletim de ocorrência',
      texto: 'A Anatel recomenda registrar um boletim de ocorrência na delegacia da sua cidade. Em São Paulo, a Delegacia Digital da Polícia Civil lista roubo, furto e perda entre as ocorrências que podem ser registradas on-line; é preciso criar uma conta.',
      fonte: delegacia,
    },
    {
      titulo: 'Peça à operadora o bloqueio da linha e do aparelho',
      texto: 'Entre em contato com a sua operadora, por qualquer canal de atendimento, para pedir o bloqueio da linha (chip) e do telefone. O bloqueio da linha impede que ela seja usada em outro aparelho e gere custos; o do aparelho impede que ele acesse as redes móveis brasileiras. Para pedir, tenha à mão o número da linha, a data e a hora do ocorrido e dados que confirmem a sua identificação. Em aparelho com mais de um chip, o bloqueio vale para todos os IMEIs.',
      fonte: anatel,
    },
    {
      titulo: 'Use a ferramenta do fabricante',
      texto: 'Em aparelhos mais modernos, a Anatel recomenda usar a ferramenta do fabricante para localizar e bloquear o aparelho à distância e apagar os dados armazenados: Android, android.com/find; iOS, icloud.com/find.',
      fonte: anatel,
    },
    {
      titulo: 'Conheça o aplicativo Celular Seguro',
      texto: 'O aplicativo Celular Seguro (Ministério da Justiça, Anatel e operadoras) permite pedir o bloqueio da linha, do aparelho e de alguns aplicativos, mas exige cadastro prévio do aparelho e da linha — por isso vale fazê-lo antes de precisar.',
      fonte: anatel,
    },
  ],
  textoPraticoAprovado: true, // aprovado pelo Cido em 19/12/2026 (decisão registrada em DECISOES.md, MO-03); o piloto segue ESCONDIDO (noindex)
};

export const CATEGORIAS: Record<string, CategoriaConteudo> = { celular: CELULAR };
export const conteudoDe = (slug: string): CategoriaConteudo | null => (Object.prototype.hasOwnProperty.call(CATEGORIAS, slug) ? CATEGORIAS[slug] : null);

export const urlCanonica = (caminho: string): string => `${DEFAULT_APP_URL}${caminho}`;
