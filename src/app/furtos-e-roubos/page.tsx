// /furtos-e-roubos: visão geral. Lista as categorias que já têm dados (hoje só celular). Indexável só se estiver na lista de ondas (ondas.ts).
import Link from 'next/link';
import type { Metadata } from 'next';
import s from '@/components/furtos-roubos/furtos.module.css';
import { categoriasComDados, achaLugar, formataNumero, periodoPorExtenso } from '@/lib/furtos-roubos/dados';
import { conteudoDe, urlCanonica } from '@/lib/furtos-roubos/categorias';
import { robotsDoCaminho } from '@/lib/furtos-roubos/ondas';

export const revalidate = 86400;

const TITULO = 'Furtos e roubos: dados públicos da SSP-SP por lugar';
const DESCRICAO = 'Quantos boletins de furto e roubo foram registrados em cada município e bairro de São Paulo, com base em dados públicos da SSP-SP.';
const IMAGEM = urlCanonica('/furtos-e-roubos/cartao/link/celular'); // cartão 1200×630 do estado (a raiz herdaria a imagem e o título da home)

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: urlCanonica('/furtos-e-roubos') },
  robots: robotsDoCaminho('/furtos-e-roubos'),
  openGraph: { title: TITULO, description: DESCRICAO, url: urlCanonica('/furtos-e-roubos'), type: 'website', siteName: 'Backfindr', images: [{ url: IMAGEM, width: 1200, height: 630, alt: TITULO }] },
  twitter: { card: 'summary_large_image', title: TITULO, description: DESCRICAO, images: [IMAGEM] },
};

export default function Page() {
  return (
    <>
      <header className={s.hero}>
        <div className={s.wrap}>
          <Link href="/" className={s.marca}><span aria-hidden="true">📍</span><span>Backfindr<small>FURTOS E ROUBOS · DADOS PÚBLICOS</small></span></Link>
          <h1>Furtos e roubos em São Paulo, lugar por lugar</h1>
          <p className={s.lede}>Boletins de ocorrência registrados por município e bairro, a partir de dados públicos da SSP-SP, com o que fazer em cada caso.</p>
        </div>
      </header>
      <main className={s.wrap}>
        <section aria-labelledby="t-cat">
          <h2 id="t-cat">Categorias</h2>
          <ul className={s.chips}>
            {categoriasComDados().map((slug) => {
              const c = conteudoDe(slug)!; const e = achaLugar(slug)!;
              return <li key={slug}><Link className={s.chip} href={`/furtos-e-roubos/${slug}`}>{c.objetoPlural[0].toUpperCase() + c.objetoPlural.slice(1)} · {formataNumero(e.total)} boletins · {periodoPorExtenso(e.periodo_inicio, e.periodo_fim)}</Link></li>;
            })}
          </ul>
        </section>
      </main>
    </>
  );
}
