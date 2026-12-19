// /furtos-e-roubos: visão geral. Lista as categorias que já têm dados (hoje só celular). Indexável só se estiver na lista de ondas (ondas.ts).
import Link from 'next/link';
import type { Metadata } from 'next';
import s from '@/components/furtos-roubos/furtos.module.css';
import { achaLugar, caminhoDe, lugaresDe, periodoPorExtenso } from '@/lib/furtos-roubos/dados';
import { BotaoCadastro, ComoFunciona, Fecho, Futuros, tituloAbertura } from '@/components/furtos-roubos/Blocos';
import { PERGUNTA } from '@/components/furtos-roubos/cta';
import { conteudoDe, urlCanonica } from '@/lib/furtos-roubos/categorias';
import { robotsDoCaminho } from '@/lib/furtos-roubos/ondas';

export const revalidate = 86400;

const TITULO = 'Furtos e roubos de celular em São Paulo: dados por lugar'; // o layout raiz acrescenta « | Backfindr»
const TITULO_COMPLETO = `${TITULO} | Backfindr`;
const DESCRICAO = 'Quantos boletins de furto e roubo foram registrados em cada município e bairro de São Paulo, com base em dados públicos da SSP-SP.';
const IMAGEM = urlCanonica('/furtos-e-roubos/cartao/link/celular'); // cartão 1200×630 do estado (a raiz herdaria a imagem e o título da home)

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: urlCanonica('/furtos-e-roubos') },
  robots: robotsDoCaminho('/furtos-e-roubos'),
  openGraph: { title: TITULO_COMPLETO, description: DESCRICAO, url: urlCanonica('/furtos-e-roubos'), type: 'website', siteName: 'Backfindr', images: [{ url: IMAGEM, width: 1200, height: 630, alt: TITULO_COMPLETO }] },
  twitter: { card: 'summary_large_image', title: TITULO_COMPLETO, description: DESCRICAO, images: [IMAGEM] },
};

export default function Page() {
  const c = conteudoDe('celular')!;
  const estado = achaLugar('celular')!;
  const lugares = lugaresDe('celular');
  const periodo = periodoPorExtenso(estado.periodo_inicio, estado.periodo_fim);
  return (
    <>
      <header className={s.hero}>
        <div className={s.wrap}>
          <Link href="/" className={s.marca}><span aria-hidden="true">📍</span><span>Backfindr<small>FURTOS E ROUBOS · DADOS PÚBLICOS</small></span></Link>
          <h1>{tituloAbertura(c, estado)}</h1>
          <span className={s.periodo}>{periodo[0].toUpperCase() + periodo.slice(1)} · boletins de ocorrência · dado público da SSP-SP</span>
          <p className={s.pergunta}>{PERGUNTA}</p>
          <BotaoCadastro c={c} l={estado} posicao="abertura" />
        </div>
      </header>
      <main className={s.wrap}>
        <Futuros c={c} l={estado} />
        <ComoFunciona />
        <section aria-labelledby="t-lugares">
          <h2 id="t-lugares">Veja os dados do seu lugar</h2>
          <p className={s.secSub}>Cada lugar tem a sua página, com cartão para compartilhar e texto pronto para colar.</p>
          <ul className={s.chips}>
            {lugares.map((x) => <li key={`${x.nivel}-${x.municipio_slug ?? ''}-${x.slug}`}><Link className={s.chip} href={caminhoDe(x)}>{x.nome}</Link></li>)}
          </ul>
        </section>
        <Fecho c={c} l={estado} fonte={<p className={s.fonteHub}>Fonte dos números: base pública da SSP-SP, {periodo}. <Link href="/furtos-e-roubos/celular#t-metodo">Como contamos</Link>.</p>} />
      </main>
    </>
  );
}
