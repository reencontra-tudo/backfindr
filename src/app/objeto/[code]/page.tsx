import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PublicObjectClient from './client';
import { APP_URL } from '@/lib/constants';
import { maskObjectForPublicPage, semEnderecoDeFonte } from '@/lib/objectPublicView';
import { localizacaoPublica } from '@/lib/publicLocation';
import { getSignalSource } from '@/lib/feed/signalSource';
import OcorrenciasLista from '@/components/OcorrenciasLista';
import RodapePublico from '@/components/RodapePublico';
import { TTL_PAGINA_OBJETO, tagDoObjeto } from '@/lib/cacheObjeto';
import { cidadeDoPonto, maisRecentePorCategoria, ocorrenciasDaCategoria, ocorrenciasNaRegiao, paginaLocalDaCategoria } from '@/lib/ocorrenciasRegionais';

/** Para metadados e JSON-LD: sinal público sem o «Fonte: <endereço>» na descrição (o endereço pode trazer nome de pessoa). Usuário e legado: o mesmo objeto. */
function paraSeo<T extends { source?: string | null; description?: string | null }>(obj: T): T {
  return obj.source === 'public_signal' ? { ...obj, description: semEnderecoDeFonte(obj.description) } : obj;
}

// CACHE (ISR): a página é guardada por TTL_PAGINA_OBJETO s; o TTL é só a rede de segurança. Edição, arquivamento, remoção e anonimização invalidam NA HORA
// (`invalidarOcorrencia` em `src/lib/cacheObjeto.ts`, com tag `objeto:<código>` na busca abaixo e o caminho da página). Nada nesta página depende do visitante.
// `generateStaticParams` vazio liga o cache sob demanda (sem ele o Next refaz a página a cada visita); nada é gerado no build.
export const revalidate = TTL_PAGINA_OBJETO;
export const dynamicParams = true;
export function generateStaticParams() { return []; }

async function getObject(code: string) {
  // Falha da API NÃO pode virar «não encontrado»: com cache, um 404 por erro passageiro ficaria guardado e o Google o veria como página sumida.
  // Só 404 de verdade (a API respondeu que o código não existe) vira `null`; qualquer outro erro lança, e o Next não guarda a resposta (mantém a última boa).
  try {
    // Usa o endpoint local do Next.js (não depende do FastAPI)
    const res = await fetch(`${APP_URL}/api/v1/objects/scan/${code}`, {
      next: { revalidate: TTL_PAGINA_OBJETO, tags: [tagDoObjeto(code)] },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`API do objeto respondeu ${res.status}`);
    const json = await res.json();
    // O endpoint retorna { success: true, data: {...} }
    // Sinal público: nome de pessoa mascarado no servidor (usuário e legado passam sem alteração).
    const obj = maskObjectForPublicPage(json?.data ?? json);
    // Defesa na própria página: mesmo que a API que ela consulta (em prévia/outro ambiente pode ser outra versão) devolva o endereço completo,
    // o HTML, o título, a descrição, o JSON-LD e o JSON embutido só levam «bairro, cidade - UF» e coordenada arredondada. Legado e sinal: iguais.
    return obj && obj.location ? { ...obj, location: localizacaoPublica(obj.location, { is_legacy: obj.is_legacy as boolean | null, source: obj.source }) } : obj;
  } catch (e) {
    console.error('[objeto] falha ao ler a ocorrência (a resposta não será guardada):', e instanceof Error ? e.message : e);
    throw e;
  }
}

export async function generateMetadata({ params }: { params: { code: string } }): Promise<Metadata> {
  const bruto = await getObject(params.code);
  if (!bruto) return { title: 'Objeto não encontrado' };
  const obj = paraSeo(bruto);

  const statusLabel: Record<string, string> = {
    lost: 'Perdido', found: 'Achado', returned: 'Recuperado', stolen: 'Roubado',
  };

  const locationStr = obj.location?.address ? ` — ${obj.location.address}` : '';
  const descriptionFull = `${statusLabel[obj.status] ?? 'Objeto'}: ${obj.title}${locationStr}. ${obj.description ?? ''}`.slice(0, 160);
  const canonicalUrl = `${APP_URL}/objeto/${obj.unique_code}`;

  return {
    title: `${obj.title} — ${statusLabel[obj.status] ?? 'Objeto'}`,
    description: descriptionFull,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${obj.title} | Backfindr`,
      description: descriptionFull,
      url: canonicalUrl,
      images: [
        {
          url: `${APP_URL}/api/v1/objects/${obj.unique_code}/poster?format=vertical&publico=1`,
          width: 1080,
          height: 1080,
          alt: `Cartaz de ${obj.title} - Backfindr`,
        }
      ],
      type: 'website',
      locale: 'pt_BR',
      siteName: 'Backfindr',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${obj.title} | Backfindr`,
      description: descriptionFull,
      images: [`${APP_URL}/api/v1/objects/${obj.unique_code}/poster?format=vertical&publico=1`],
    },
  };
}

function buildJsonLd(obj: Record<string, unknown>) {
  const statusLabel: Record<string, string> = {
    lost: 'Perdido', found: 'Achado', returned: 'Recuperado', stolen: 'Roubado',
  };
  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Thing',
    name: obj.title,
    description: obj.description,
    url: `${APP_URL}/objeto/${obj.unique_code}`,
    identifier: obj.unique_code,
    additionalProperty: [
      { '@type': 'PropertyValue', name: 'status', value: statusLabel[obj.status as string] ?? obj.status },
      { '@type': 'PropertyValue', name: 'category', value: obj.category },
    ],
  };
  if ((obj.photos as string[])?.length) {
    base.image = (obj.photos as string[])[0];
  }
  if (obj.location && typeof obj.location === 'object') {
    const loc = obj.location as { lat?: number; lng?: number; address?: string };
    if (loc.lat && loc.lng) {
      base.locationCreated = {
        '@type': 'Place',
        name: loc.address ?? 'Brasil',
        geo: { '@type': 'GeoCoordinates', latitude: loc.lat, longitude: loc.lng },
      };
    }
  }
  if (obj.created_at) base.dateCreated = obj.created_at;
  if (obj.updated_at) base.dateModified = obj.updated_at;
  return base;
}

export default async function PublicObjectPage({ params }: { params: { code: string } }) {
  const obj = await getObject(params.code);
  if (!obj) notFound();
  const jsonLd = buildJsonLd(paraSeo(obj));
  // Só SINAL PÚBLICO ganha a fonte (para a tela «extraído de notícia pública»). Objeto de usuário e do legado: nada muda (nem a prop).
  const signalProps = obj.source === 'public_signal' ? { signalSource: await getSignalSource(String(obj.id)) } : {};
  // Texto VISÍVEL da página (e o JSON que o Next embute para ela): sem o endereço da fonte, que pode trazer nome de pessoa no caminho. Só sinal público.
  // Título/descrição do SEO (generateMetadata) e o JSON-LD continuam como estavam (decisão: não mexer neles neste PR).
  const objTela = obj.source === 'public_signal' ? { ...obj, description: semEnderecoDeFonte(obj.description) } : obj;

  // «Ocorrências relacionadas» + link para a página da cidade/categoria: links reais no HTML do servidor, para o Google chegar às outras ocorrências sem depender
  // só do sitemap. Mesma categoria e mesma região; as vizinhas no TEMPO (anteriores e posteriores) encadeiam as páginas. Legado entra (nunca é ocultado).
  // Só saem código, título (com máscara de nome), situação e categoria. Sem coordenada ou com falha de leitura: o bloco só não aparece.
  const loc = obj.location as { lat?: unknown; lng?: unknown } | null | undefined;
  const lat = Number(loc?.lat), lng = Number(loc?.lng);
  const temPonto = Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
  const categoria = typeof obj.category === 'string' && obj.category ? obj.category : null;
  const cidade = temPonto ? await cidadeDoPonto(lat, lng) : null;
  const relacionadas = temPonto && categoria
    ? await ocorrenciasNaRegiao({
        latitude: lat, longitude: lng, raioKm: cidade?.raioKm ?? 25, categorias: [categoria],
        excluirCodigo: String(obj.unique_code ?? params.code), proximasDe: (obj.created_at as string | undefined) ?? null, limite: 8,
      })
    : [];
  // Fila da categoria (anterior, seguinte, ±10, ±100 por ordem de cadastro): não depende de coordenada nem de cidade, então NENHUMA ocorrência (legado inclusive)
  // fica sem link interno. Mede-se com a consulta de alcançabilidade registrada no BACKFINDR.md.
  const naCategoria = await ocorrenciasDaCategoria(categoria, String(obj.unique_code ?? params.code));
  // Porta de entrada de cada outra categoria (a mais recente de cada uma): garante que toda fila de categoria tem link de entrada.
  const outrasCategorias = await maisRecentePorCategoria(categoria);
  const paginaLocal = paginaLocalDaCategoria(categoria);
  const ligacaoCidade = cidade
    ? { href: paginaLocal ? `/achados-perdidos/${cidade.slug}/${paginaLocal}` : `/achados-perdidos/${cidade.slug}`, texto: `Achados e perdidos em ${cidade.nome}` }
    : { href: '/achados-perdidos', texto: 'Achados e perdidos por cidade' };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PublicObjectClient obj={objTela} {...signalProps} />
      <div className="mx-auto max-w-3xl px-4 pb-6">
        {relacionadas.length > 0 ? (
          <OcorrenciasLista
            titulo="Ocorrências relacionadas"
            apoio={cidade ? `Outros registros públicos da mesma categoria perto de ${cidade.nome}.` : 'Outros registros públicos da mesma categoria na região.'}
            itens={relacionadas}
            ligacao={ligacaoCidade}
          />
        ) : (
          <p className="my-6"><a href={ligacaoCidade.href} className="text-sm font-semibold text-teal-400 hover:underline">{ligacaoCidade.texto}</a></p>
        )}
        <OcorrenciasLista
          titulo="Mais desta categoria"
          apoio="Outras ocorrências públicas da mesma categoria, em ordem de cadastro."
          itens={naCategoria}
        />
        <OcorrenciasLista
          titulo="Outras categorias"
          apoio="A ocorrência mais recente de cada uma das outras categorias."
          itens={outrasCategorias}
        />
      </div>
      <RodapePublico />
    </>
  );
}
