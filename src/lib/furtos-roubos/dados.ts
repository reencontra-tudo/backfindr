// Dados das páginas /furtos-e-roubos. Lê SÓ o agregado versionado em src/data/furtos-roubos/<categoria>.agregado.json (gerado por
// tools/furtos-roubos-agregar.mjs). Nunca consulta banco. Modelo genérico por categoria: para incluir outra categoria, acrescente o par
// <categoria>.regras.json + <categoria>.agregado.json e registre-a em CATEGORIAS (src/lib/furtos-roubos/categorias.ts).
import celular from '@/data/furtos-roubos/celular.agregado.json';

export type Nivel = 'estado' | 'municipio' | 'bairro';

export interface Lugar {
  categoria: string;
  nivel: Nivel;
  slug: string;
  nome: string;
  municipio: string;
  municipio_slug?: string;
  periodo_inicio: string; // aaaa-mm
  periodo_fim: string;
  meses: number;
  total: number;
  furto: number;
  roubo: number;
  ambos: number;
  furto_art156: number;
  fonte: string;
}

export interface Agregado { categoria: string; periodo_inicio: string; periodo_fim: string; meses: number; lugares: Lugar[] }

const AGREGADOS: Record<string, Agregado> = { celular: celular as Agregado };

export const categoriasComDados = (): string[] => Object.keys(AGREGADOS);
export const agregadoDe = (categoria: string): Agregado | null => (Object.prototype.hasOwnProperty.call(AGREGADOS, categoria) ? AGREGADOS[categoria] : null);

/** Lugares da categoria; undefined/'' = estado. Slug desconhecido → null (a rota responde 404). */
export function achaLugar(categoria: string, municipio?: string, bairro?: string): Lugar | null {
  const ag = agregadoDe(categoria); if (!ag) return null;
  if (!municipio) return ag.lugares.find((l) => l.nivel === 'estado') ?? null;
  if (!bairro) return ag.lugares.find((l) => l.nivel === 'municipio' && l.slug === municipio) ?? null;
  return ag.lugares.find((l) => l.nivel === 'bairro' && l.slug === bairro && l.municipio_slug === municipio) ?? null;
}

export function caminhoDe(l: Lugar): string {
  const base = `/furtos-e-roubos/${l.categoria}`;
  if (l.nivel === 'estado') return base;
  if (l.nivel === 'municipio') return `${base}/${l.slug}`;
  return `${base}/${l.municipio_slug}/${l.slug}`;
}

export const formataNumero = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** «janeiro a outubro de 2026» (ou «janeiro a outubro de 2026» com anos iguais; com anos diferentes, cita os dois). */
export function periodoPorExtenso(inicio: string, fim: string): string {
  const [ai, mi] = inicio.split('-').map(Number); const [af, mf] = fim.split('-').map(Number);
  return ai === af ? `${MESES[mi - 1]} a ${MESES[mf - 1]} de ${af}` : `${MESES[mi - 1]} de ${ai} a ${MESES[mf - 1]} de ${af}`;
}

/** Dias corridos do período (do dia 1 do mês inicial ao último dia do mês final). */
export function diasDoPeriodo(inicio: string, fim: string): number {
  const [ai, mi] = inicio.split('-').map(Number); const [af, mf] = fim.split('-').map(Number);
  return Math.round((Date.UTC(af, mf, 1) - Date.UTC(ai, mi - 1, 1)) / 86_400_000);
}

export const mediaPorMes = (l: Lugar): number => l.total / l.meses;
export const mediaPorDia = (l: Lugar): number => l.total / diasDoPeriodo(l.periodo_inicio, l.periodo_fim);

/** Todos os lugares de uma categoria, na ordem do agregado (estado, municípios, bairros). Sem ordenar por número. */
export const lugaresDe = (categoria: string): Lugar[] => agregadoDe(categoria)?.lugares ?? [];
