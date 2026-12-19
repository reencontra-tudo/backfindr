// Corpo comum das páginas de lugar (estado, município, bairro) de /furtos-e-roubos. Componente de SERVIDOR: todo o texto e os números saem no HTML.
import Link from 'next/link';
import s from './furtos.module.css';
import CopiarTexto from './CopiarTexto';
import CtaLink from './CtaLink';
import { CTA_BOTAO, CTA_DESTINO, CTA_TEXTO, CTA_TITULO } from './cta';
import { agregadoDe, caminhoDe, diasDoPeriodo, formataNumero, lugaresDe, mediaPorDia, mediaPorMes, periodoPorExtenso, type Lugar } from '@/lib/furtos-roubos/dados';
import { urlCanonica, type CategoriaConteudo } from '@/lib/furtos-roubos/categorias';

export const tituloH1 = (c: CategoriaConteudo, l: Lugar) => c.tituloDoLugar(l.nome, l.nivel === 'estado');

export function textoParaColar(c: CategoriaConteudo, l: Lugar): string {
  const periodo = periodoPorExtenso(l.periodo_inicio, l.periodo_fim);
  return `${l.nome}: ${formataNumero(l.total)} ${c.objetoPlural} furtados e roubados de ${periodo} (boletins de ocorrência, dado público da SSP-SP).\nDados e fonte: ${urlCanonica(caminhoDe(l))}\n${CTA_TITULO}: backfindr.com`;
}

export default function Pagina({ c, l }: { c: CategoriaConteudo; l: Lugar }) {
  const ag = agregadoDe(c.slug)!;
  const periodo = periodoPorExtenso(l.periodo_inicio, l.periodo_fim);
  const dias = diasDoPeriodo(l.periodo_inicio, l.periodo_fim);
  const outros = lugaresDe(c.slug).filter((x) => x !== l);
  const colar = textoParaColar(c, l);
  const cartao = `/furtos-e-roubos/cartao/4x5/${[c.slug, l.nivel === 'estado' ? null : l.nivel === 'municipio' ? l.slug : l.municipio_slug, l.nivel === 'bairro' ? l.slug : null].filter(Boolean).join('/')}`;
  const cartaoBaixar = cartao.replace('/4x5/', '/4x5-baixar/');
  const filhos = l.nivel === 'estado' ? lugaresDe(c.slug).filter((x) => x.nivel === 'municipio')
    : l.nivel === 'municipio' ? lugaresDe(c.slug).filter((x) => x.nivel === 'bairro' && x.municipio_slug === l.slug) : [];
  const niveis = l.nivel === 'estado' ? 'Municípios' : 'Bairros';

  return (
    <>
      <header className={s.hero}>
        <div className={s.wrap}>
          <Link href="/furtos-e-roubos" className={s.marca}>
            <span aria-hidden="true">📍</span>
            <span>Backfindr<small>FURTOS E ROUBOS · DADOS PÚBLICOS</small></span>
          </Link>
          <h1>{tituloH1(c, l)}</h1>
          <p className={s.lede}>Quantos boletins de ocorrência de furto e roubo de {c.objetoSingular} foram registrados {l.nivel === 'estado' ? 'no' : 'em'} {l.nome}, com base no dado público da SSP-SP.</p>
          <span className={s.periodo}>{periodo} · só {c.objetoPlural} · dado público da SSP-SP</span>
          <div className={s.totais}>
            <div className={s.total}>
              <div className={s.rot}>Boletins de furto e roubo</div>
              <div className={s.num}>{formataNumero(l.total)}</div>
              <div className={s.sub}>≈ {formataNumero(mediaPorMes(l))} por mês e ≈ {formataNumero(mediaPorDia(l))} por dia, em média, em {l.meses} meses ({dias} dias)</div>
            </div>
            <div className={s.total}>
              <div className={s.rot}>Furtos</div>
              <div className={`${s.num} ${s.numMenor}`}>{formataNumero(l.furto)}</div>
              <div className={s.sub}>boletins com furto</div>
            </div>
            <div className={s.total}>
              <div className={s.rot}>Roubos</div>
              <div className={`${s.num} ${s.numMenor}`}>{formataNumero(l.roubo)}</div>
              <div className={s.sub}>boletins com roubo</div>
            </div>
          </div>
          <p className={s.nota}>O total é o número que vale: um mesmo boletim pode registrar furto e roubo, então a soma dos dois pode passar o total por uma diferença pequena. Fonte: SSP-SP, dado público. Dados de {ag.periodo_inicio.split('-').reverse().join('/')} a {ag.periodo_fim.split('-').reverse().join('/')}.</p>
        </div>
      </header>

      <main className={s.wrap}>
        <section aria-labelledby="t-lugares">
          <h2 id="t-lugares">{filhos.length ? `${niveis} desta página e outros lugares` : 'Outros lugares'}</h2>
          <p className={s.secSub}>Cada lugar tem a sua própria página. Os recortes são diferentes entre si e não se somam.</p>
          <ul className={s.chips}>
            {[...filhos, ...outros.filter((x) => !filhos.includes(x))].map((x) => (
              <li key={`${x.nivel}-${x.municipio_slug ?? ''}-${x.slug}`}><Link className={s.chip} href={caminhoDe(x)}>{x.nome}</Link></li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="t-cartao">
          <h2 id="t-cartao">Cartão para compartilhar</h2>
          <p className={s.secSub}>O número, o período, a fonte e o backfindr.com ficam dentro da própria imagem.</p>
          <div className={s.cartaoArea}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={s.cartaoImg} src={cartao} width={1080} height={1350} alt={`Cartão: ${formataNumero(l.total)} ${c.objetoPlural} furtados e roubados em ${l.nome}, ${periodo}. Fonte: SSP-SP, dado público.`} loading="lazy" />
            <div className={s.acoes}>
              <h3>Texto pronto para colar</h3>
              <p>Cole no WhatsApp, no grupo do bairro ou na legenda. O endereço desta página já vai no texto.</p>
              <div className={s.colar}>{colar}</div>
              <div className={s.botoes}>
                <CopiarTexto texto={colar} />
                <a className={`${s.btn} ${s.btnS}`} href={cartaoBaixar} download>Baixar cartão (imagem)</a>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="t-pratico">
          <h2 id="t-pratico">O que fazer se furtarem ou roubarem o seu celular</h2>
          <p className={s.secSub}>Passos de fontes oficiais. Cada passo mostra de onde veio e a data em que foi conferido.</p>
          {!c.textoPraticoAprovado && <div className={s.pendente}><strong>Texto pendente de aprovação do Cido.</strong> Esta marca some quando o texto for aprovado.</div>}
          <ol className={s.passos}>
            {c.passosPraticos.map((p) => (
              <li key={p.titulo} className={s.passo}>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
                <span className={s.fonteLink}>Fonte: <a href={p.fonte.url} rel="noopener noreferrer" target="_blank">{p.fonte.rotulo}</a> (conferido em {p.fonte.verificadoEm})</span>
              </li>
            ))}
          </ol>
        </section>

        <div className={s.cta}>
          <div>
            <h2>{CTA_TITULO}</h2>
            <p>{CTA_TEXTO}</p>
          </div>
          <div className={s.caixa}>
            <div className={s.dom}>backfindr.com</div>
            <p>Cadastro do seu celular no Backfindr.</p>
            <CtaLink className={s.btn} href={CTA_DESTINO} categoria={c.slug} nivel={l.nivel}>{CTA_BOTAO}</CtaLink>
          </div>
        </div>

        <section aria-labelledby="t-metodo">
          <h2 id="t-metodo">Como contamos</h2>
          <div className={s.metodo}>
            {c.comoContamos.map((p, i) => <p key={i}>{p.replace('{periodo}', periodo)}</p>)}
          </div>
        </section>

        <footer className={s.rodape}>
          Fonte: <a href={c.fonteUrl} rel="noopener noreferrer" target="_blank">{c.fonteNome}</a>. Os números mudam a cada atualização mensal da base. Não é tempo real.
          <br />Backfindr · <Link href="/">backfindr.com</Link>
        </footer>
      </main>
    </>
  );
}
