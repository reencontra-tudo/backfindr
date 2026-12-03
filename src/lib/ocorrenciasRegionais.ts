// Listas de ocorrências com LINK para /objeto/<código>, desenhadas no SERVIDOR (HTML que o Google lê): home, páginas de cidade e categoria
// e o bloco «Ocorrências relacionadas» da página do objeto. Só leitura. Sem contagens e sem totais: a lista nunca diz quantas existem.
//
// Regras (as mesmas das demais saídas públicas):
//  • Só ocorrência pública, perdida, achada ou roubada, com código. «Achado» nunca é do legado (igual à lista pública).
//  • LEGADO (Webjetos) ENTRA nas listas por região e nas relacionadas (nada é ocultado nem rebaixado de verdade: ele só vem depois dos cadastros
//    atuais quando a lista tem poucas vagas). Na home («recentes») o legado não aparece, porque ele não é «recente».
//  • Título: sinal público e cadastro de usuário saem com a máscara de nome de pessoa (a mesma do Feed); legado sai como está.
//  • Nenhum endereço, coordenada, telefone, e-mail, descrição ou dono sai daqui: só código, título, situação e categoria.
import { query } from '@/lib/db';
import { maskPersonNames } from '@/lib/privacy/maskPersonNames';
import { STATUS_LABELS } from '@/lib/feed/time';
import { CATEGORIA_ROTULO, ehCategoriaConhecida } from '@/lib/categorias';

/** Categoria da página local (`/achados-perdidos/<cidade>/<categoria>`) → categorias gravadas em `objects.category`. «geral» = todas. */
export const CATEGORIAS_DO_OBJETO_POR_PAGINA_LOCAL: Readonly<Record<string, readonly string[]>> = {
  celular: ['phone'],
  pet: ['pet'],
  documento: ['document'],
  veiculo: ['vehicle'],
  chave: ['keys'],
  bagagem: ['bag'],
};

/** Categoria gravada → página local que existe para ela (só as 6 que têm página própria; as demais levam só à página da cidade). */
export function paginaLocalDaCategoria(categoria: string | null | undefined): string | null {
  for (const [slug, cats] of Object.entries(CATEGORIAS_DO_OBJETO_POR_PAGINA_LOCAL)) if (cats.includes(String(categoria ?? ''))) return slug;
  return null;
}

export interface OcorrenciaLink {
  code: string;
  titulo: string;
  status: string;
  statusRotulo: string;
  categoriaRotulo: string;
}

const TITULO_MAX = 100;

interface Linha { code: string | null; title: string | null; status: string; category: string | null; is_legacy: boolean | null }

/** Linha do banco → item público. Devolve null se não houver código utilizável. */
export function paraOcorrenciaLink(r: Linha): OcorrenciaLink | null {
  const code = typeof r.code === 'string' ? r.code.trim() : '';
  if (!code || !/^[A-Za-z0-9_-]{3,64}$/.test(code)) return null;
  const bruto = typeof r.title === 'string' ? r.title.trim() : '';
  const comMascara = r.is_legacy === true ? bruto : (maskPersonNames(bruto) || bruto);
  const categoriaRotulo = ehCategoriaConhecida(r.category ?? '') ? CATEGORIA_ROTULO[r.category as keyof typeof CATEGORIA_ROTULO] : 'Outro';
  const statusRotulo = STATUS_LABELS[r.status] ?? 'Ocorrência';
  const base = comMascara || `${categoriaRotulo} — ${statusRotulo.toLowerCase()}`;
  const titulo = base.length > TITULO_MAX ? `${base.slice(0, TITULO_MAX - 1).trimEnd()}…` : base;
  return { code, titulo, status: r.status, statusRotulo, categoriaRotulo };
}

// Mesma regra de «público» da lista pública (/api/v1/objects/public): is_public, lost/found/stolen, achado nunca do legado. Mais: precisa de código.
const ELEGIVEL = `o.is_public = true
  AND o.status IN ('lost', 'found', 'stolen')
  AND o.qr_code IS NOT NULL
  AND (o.status <> 'found' OR o.is_legacy IS NOT TRUE)`;

// Distância em km (esfera) entre ($1, $2) e a ocorrência. Só linhas com coordenada.
const DISTANCIA_KM = `6371 * acos(LEAST(1, GREATEST(-1,
    cos(radians($1::float8)) * cos(radians(o.latitude::float8)) * cos(radians(o.longitude::float8) - radians($2::float8))
  + sin(radians($1::float8)) * sin(radians(o.latitude::float8)))))`;

const COLUNAS = `o.qr_code AS code, o.title, o.status, o.category, o.is_legacy`;

function limiteSeguro(n: number, max = 30): number {
  return Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), 1), max) : 12;
}

function converter(rows: unknown[]): OcorrenciaLink[] {
  const vistos = new Set<string>();
  const out: OcorrenciaLink[] = [];
  for (const r of rows as Linha[]) {
    const item = paraOcorrenciaLink(r);
    if (!item || vistos.has(item.code)) continue;
    vistos.add(item.code);
    out.push(item);
  }
  return out;
}

/** Ocorrências RECENTES de cadastros atuais (usuários e sinais públicos; sem legado), para a home. Falha de leitura devolve lista vazia. */
export async function ocorrenciasRecentes(limite = 12): Promise<OcorrenciaLink[]> {
  try {
    const r = await query(
      `SELECT ${COLUNAS} FROM objects o WHERE ${ELEGIVEL} AND o.is_legacy IS NOT TRUE ORDER BY o.created_at DESC, o.id LIMIT $1`,
      [limiteSeguro(limite)],
    );
    return converter(r.rows);
  } catch (e) {
    console.warn('[ocorrenciasRegionais] recentes indisponíveis', e instanceof Error ? e.message : e);
    return [];
  }
}

export interface ConsultaRegiao {
  latitude: number;
  longitude: number;
  raioKm: number;
  /** Categorias GRAVADAS aceitas (null/ausente = todas). */
  categorias?: readonly string[] | null;
  limite?: number;
  /** Código da própria ocorrência, que não entra na lista dela mesma. */
  excluirCodigo?: string | null;
  /** Se informado, ordena pela PROXIMIDADE NO TEMPO desta data (vizinhas anteriores e posteriores): isso encadeia as páginas e faz todas serem alcançáveis por link. */
  proximasDe?: Date | string | null;
}

/**
 * Ocorrências reais dentro do raio. Ordem padrão: cadastros atuais primeiro (mais recentes), legado depois; com `proximasDe`, as mais próximas no tempo.
 * Falha de leitura ou coordenada inválida devolve lista vazia (a página só não mostra o bloco).
 */
export async function ocorrenciasNaRegiao(c: ConsultaRegiao): Promise<OcorrenciaLink[]> {
  const lat = Number(c.latitude), lng = Number(c.longitude), raio = Number(c.raioKm);
  if (![lat, lng, raio].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || raio <= 0) return [];
  const params: unknown[] = [lat, lng, Math.min(raio, 200)];
  const cond: string[] = [ELEGIVEL, 'o.latitude IS NOT NULL', 'o.longitude IS NOT NULL', `${DISTANCIA_KM} <= $3::float8`];
  if (c.categorias && c.categorias.length > 0) { params.push([...c.categorias]); cond.push(`o.category = ANY($${params.length}::text[])`); }
  if (c.excluirCodigo) { params.push(String(c.excluirCodigo)); cond.push(`o.qr_code <> $${params.length}`); }
  let ordem = `(o.is_legacy IS TRUE), o.created_at DESC, o.id`;
  const quando = c.proximasDe ? new Date(c.proximasDe) : null;
  if (quando && Number.isFinite(quando.getTime())) {
    params.push(quando.toISOString());
    ordem = `abs(extract(epoch FROM (o.created_at - $${params.length}::timestamp))), o.id`;
  }
  params.push(limiteSeguro(c.limite ?? 12));
  try {
    const r = await query(`SELECT ${COLUNAS} FROM objects o WHERE ${cond.join(' AND ')} ORDER BY ${ordem} LIMIT $${params.length}`, params);
    return converter(r.rows);
  } catch (e) {
    console.warn('[ocorrenciasRegionais] região indisponível', e instanceof Error ? e.message : e);
    return [];
  }
}

/** Saltos (em posições da fila da categoria, por ordem de cadastro) das ocorrências ligadas a cada página: anterior e seguinte, +/-10 e +/-100.
 *  Todas as ocorrências de uma categoria formam UMA fila; cada página liga a vizinhas dela. Assim nenhuma fica sem link por falta de coordenada ou de cidade
 *  (o legado inclusive) e o caminho de uma ponta à outra tem poucos passos (os saltos de 10 e 100 evitam uma corrente de mil páginas). */
export const SALTOS_DA_CATEGORIA = [-100, -10, -1, 1, 10, 100] as const;

/**
 * Vizinhas na fila da categoria da ocorrência `codigo` (categoria vazia/nula = a fila das «sem categoria»). Não depende de coordenada nem de cidade.
 * Mesma elegibilidade das demais listas (a do sitemap). Falha de leitura devolve lista vazia.
 */
export async function ocorrenciasDaCategoria(categoria: string | null | undefined, codigo: string): Promise<OcorrenciaLink[]> {
  const cat = typeof categoria === 'string' ? categoria : '';
  if (!codigo) return [];
  try {
    const r = await query(
      `WITH fila AS (
         SELECT ${COLUNAS}, row_number() OVER (ORDER BY o.created_at, o.id) AS pos
           FROM objects o WHERE ${ELEGIVEL} AND COALESCE(o.category, '') = $1),
       alvo AS (SELECT pos FROM fila WHERE code = $2)
       SELECT fila.code, fila.title, fila.status, fila.category, fila.is_legacy
         FROM fila, alvo WHERE (fila.pos - alvo.pos) = ANY($3::int[]) ORDER BY fila.pos`,
      [cat, codigo, [...SALTOS_DA_CATEGORIA]],
    );
    return converter(r.rows);
  } catch (e) {
    console.warn('[ocorrenciasRegionais] fila da categoria indisponível', e instanceof Error ? e.message : e);
    return [];
  }
}

/**
 * A ocorrência mais RECENTE de cada categoria (uma por categoria), menos a categoria informada: porta de entrada para toda fila de categoria.
 * Sem isto, uma categoria que só tem ocorrências fora das listas de cidade (ex.: duas do legado) ficaria sem nenhum link de entrada.
 * Mesma elegibilidade das demais listas. Falha de leitura devolve lista vazia.
 */
export async function maisRecentePorCategoria(excluirCategoria?: string | null): Promise<OcorrenciaLink[]> {
  const exc = typeof excluirCategoria === 'string' ? excluirCategoria : '';
  try {
    const r = await query(
      `SELECT DISTINCT ON (COALESCE(o.category, '')) ${COLUNAS}
         FROM objects o WHERE ${ELEGIVEL} AND COALESCE(o.category, '') <> $1
        ORDER BY COALESCE(o.category, ''), o.created_at DESC, o.id`,
      [exc],
    );
    return converter(r.rows);
  } catch (e) {
    console.warn('[ocorrenciasRegionais] entradas por categoria indisponíveis', e instanceof Error ? e.message : e);
    return [];
  }
}

export interface CidadeProxima { slug: string; nome: string; uf: string; raioKm: number; latitude: number; longitude: number }

/** Cidade cadastrada cujo raio contém o ponto (a mais próxima do centro). null se nenhuma ou se a leitura falhar. */
export async function cidadeDoPonto(latitude: number, longitude: number): Promise<CidadeProxima | null> {
  const lat = Number(latitude), lng = Number(longitude);
  if (![lat, lng].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const dist = DISTANCIA_KM.replace(/o\.latitude/g, 'm.latitude').replace(/o\.longitude/g, 'm.longitude');
  try {
    const r = await query(
      `SELECT m.slug, m.name, m.state_code, COALESCE(m.radius_km, 25)::float8 AS raio, m.latitude::float8 AS lat, m.longitude::float8 AS lng, ${dist} AS d
         FROM municipalities m
        WHERE m.latitude IS NOT NULL AND m.longitude IS NOT NULL AND ${dist} <= COALESCE(m.radius_km, 25)::float8
        ORDER BY d ASC LIMIT 1`,
      [lat, lng],
    );
    const m = r.rows[0] as { slug: string; name: string; state_code: string; raio: number; lat: number; lng: number } | undefined;
    return m ? { slug: m.slug, nome: m.name, uf: String(m.state_code).trim(), raioKm: Number(m.raio), latitude: m.lat, longitude: m.lng } : null;
  } catch (e) {
    console.warn('[ocorrenciasRegionais] cidade indisponível', e instanceof Error ? e.message : e);
    return null;
  }
}
