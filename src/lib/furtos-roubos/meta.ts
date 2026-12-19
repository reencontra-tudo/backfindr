import type { Metadata } from 'next';
import { caminhoDe, formataNumero, periodoPorExtenso, type Lugar } from './dados';
import { urlCanonica, type CategoriaConteudo } from './categorias';
import { robotsDoCaminho } from './ondas';

/** Metadados de uma página de lugar: título próprio (diferente de /map e /achados-perdidos), canonical absoluto sem www; `robots` vem da lista de ondas (ondas.ts): na lista index,follow; fora dela noindex,nofollow. */
export function metadadosDoLugar(c: CategoriaConteudo, l: Lugar): Metadata {
  const titulo = c.tituloDoLugar(l.nome, l.nivel === 'estado');
  const periodo = periodoPorExtenso(l.periodo_inicio, l.periodo_fim);
  const descricao = `${formataNumero(l.total)} boletins de furto e roubo de ${c.objetoSingular} ${l.nivel === 'estado' ? 'no' : 'em'} ${l.nome}, de ${periodo}. Dado público da SSP-SP, com o que fazer e como contamos.`;
  const url = urlCanonica(caminhoDe(l));
  const caminhoCartao = caminhoDe(l).replace('/furtos-e-roubos/', '/furtos-e-roubos/cartao/link/');
  return {
    title: titulo,
    description: descricao,
    alternates: { canonical: url },
    robots: robotsDoCaminho(caminhoDe(l)),
    openGraph: { title: titulo, description: descricao, url, type: 'article', siteName: 'Backfindr', images: [{ url: urlCanonica(caminhoCartao), width: 1200, height: 630, alt: `${titulo}: ${formataNumero(l.total)} boletins, ${periodo}` }] },
    twitter: { card: 'summary_large_image', title: titulo, description: descricao, images: [urlCanonica(caminhoCartao)] },
  };
}
