// Blocos de texto comuns ao hub /furtos-e-roubos e às páginas de lugar (versão de texto de 19/12/2026). Componentes de SERVIDOR: o texto sai no HTML.
// Nenhum número do Backfindr aqui (decisão do Marcos, 19/12/2026): os únicos números das páginas são os da SSP-SP, vindos do agregado.
import s from './furtos.module.css';
import CtaLink from './CtaLink';
import { comoFunciona, CTA_BOTAO, CTA_DESTINO, FECHO_TITULO, futuroCom, FUTURO_SEM, FUTUROS_SUB, FUTUROS_TITULO, GARANTIAS, GARANTIA_SEPARADOR, type PosicaoCta } from './cta';
import { imeiNaPagina } from './imeiFlag';
import { formataNumero, type Lugar } from '@/lib/furtos-roubos/dados';
import type { CategoriaConteudo } from '@/lib/furtos-roubos/categorias';

/** «no estado de São Paulo» / «em Pinheiros». */
export const emLugar = (l: Lugar): string => (l.nivel === 'estado' ? `no ${l.nome.charAt(0).toLowerCase()}${l.nome.slice(1)}` : `em ${l.nome}`);

/** Abertura: «189.184 celulares furtados e roubados no estado de São Paulo em 10 meses». Número e meses vêm do agregado. */
export const tituloAbertura = (c: CategoriaConteudo, l: Lugar): string => `${formataNumero(l.total)} ${c.objetoPlural} furtados e roubados ${emLugar(l)} em ${l.meses} meses`;

/** Botão de cadastro + a linha de garantia logo abaixo (só o que está provado). */
export function BotaoCadastro({ c, l, posicao }: { c: CategoriaConteudo; l: Lugar; posicao: PosicaoCta }) {
  return (
    <div className={s.blocoCta}>
      <CtaLink className={`${s.btn} ${s.btnP} ${s.btnGrande}`} href={CTA_DESTINO} categoria={c.slug} nivel={l.nivel} posicao={posicao}>{CTA_BOTAO}</CtaLink>
      <p className={s.garantia}>{GARANTIAS.join(GARANTIA_SEPARADOR)}</p>
    </div>
  );
}

export function Futuros({ c, l }: { c: CategoriaConteudo; l: Lugar }) {
  return (
    <section aria-labelledby="t-futuros">
      <h2 id="t-futuros">{FUTUROS_TITULO}</h2>
      <p className={s.secSub}>{FUTUROS_SUB}</p>
      <div className={s.dois}>
        <div className={s.col}><h3>Sem cadastro</h3><p>{FUTURO_SEM}</p></div>
        <div className={`${s.col} ${s.colCom}`}><h3>Com cadastro preventivo</h3><p>{futuroCom(imeiNaPagina())}</p></div>
      </div>
      <BotaoCadastro c={c} l={l} posicao="futuros" />
    </section>
  );
}

export function ComoFunciona({ l }: { l?: Lugar }) {
  return (
    <section aria-labelledby="t-como">
      <h2 id="t-como">{l ? `Como funciona ${emLugar(l)}` : 'Como funciona'}</h2>
      <ol className={s.passos}>
        {comoFunciona(imeiNaPagina()).map((p) => (
          <li key={p.titulo} className={s.passo}>
            <h3>{p.titulo}</h3>
            {p.texto && <p>{p.texto}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Fecho({ c, l, fonte }: { c: CategoriaConteudo; l: Lugar; fonte?: React.ReactNode }) {
  return (
    <div className={s.fecho}>
      <h2>{FECHO_TITULO}</h2>
      <BotaoCadastro c={c} l={l} posicao="fecho" />
      {fonte}
    </div>
  );
}
