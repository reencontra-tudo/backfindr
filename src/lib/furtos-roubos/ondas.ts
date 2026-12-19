// Ondas de abertura das páginas /furtos-e-roubos ao Google. ÚNICA fonte da verdade do que é indexável:
//  - página que está na lista: `index, follow` e entra em /furtos-e-roubos/sitemap.xml;
//  - qualquer outra página do piloto (ex.: outro bairro): continua `noindex, nofollow` e fora do sitemap.
// Expandir uma onda futura = editar SÓ esta lista (e a data abaixo, se os dados forem regerados).
// Voltar tudo a noindex = esvaziar a lista (ver docs/furtos-e-roubos/ABERTURA-ONDA-1.md).
// Decisão do Marcos (19/12/2026): a onda 2 só sai depois de 1 mês de medição da onda 1.
import type { Metadata } from 'next';
import { urlCanonica } from './categorias';

export const ONDA_ATUAL: readonly string[] = [
  '/furtos-e-roubos',
  '/furtos-e-roubos/celular',
  '/furtos-e-roubos/celular/sao-paulo',
  '/furtos-e-roubos/celular/guarulhos',
  '/furtos-e-roubos/celular/sao-paulo/pinheiros',
  '/furtos-e-roubos/celular/sao-paulo/bela-vista',
];

/** Data (AAAA-MM-DD) em que o agregado de dados foi gerado pela última vez; vira o `lastmod` do sitemap (fixo, nunca `new Date()`). */
export const DADOS_ATUALIZADOS_EM = '2026-12-19';

const normaliza = (caminho: string) => caminho.replace(/\/+$/, '') || '/';

export const paginaIndexavel = (caminho: string): boolean => ONDA_ATUAL.includes(normaliza(caminho));

export const robotsDoCaminho = (caminho: string): NonNullable<Metadata['robots']> =>
  paginaIndexavel(caminho) ? { index: true, follow: true } : { index: false, follow: false };

export const urlsDoSitemap = (): string[] => ONDA_ATUAL.map((c) => urlCanonica(c));
