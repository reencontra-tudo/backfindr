// Cache da página pública da ocorrência (/objeto/[code]) e INVALIDAÇÃO IMEDIATA quando a ocorrência muda.
//
// A página é renderizada no servidor e guardada (ISR, TTL abaixo). O TTL é só a rede de segurança: o que garante que uma edição, um arquivamento, uma remoção ou uma
// anonimização apareçam NA HORA é chamar `invalidarOcorrencia` DEPOIS de gravar. Regras:
//   • Toda rota ou rotina que faz UPDATE/DELETE em `objects` e muda o que a página mostra (título, descrição, situação, categoria, local, fotos, titular, existência,
//     visibilidade) PRECISA chamar `invalidarOcorrencia(...)` depois de gravar, com o código (`qr_code`) da ocorrência quando souber.
//     O teste `tests/cache-objeto.test.ts` varre o código e FALHA se uma rota nova que altera `objects` não chamar esta função (ou não estiver na lista de exceções
//     com motivo). Uma futura rotina de ANONIMIZAÇÃO de ocorrência/conta entra nessa regra sem precisar de aviso.
//   • Além da página da própria ocorrência (tag + caminho), a invalidação também vale para as listas que mostram o título dela: as páginas de OUTRAS ocorrências
//     («relacionadas», «mais desta categoria», «outras categorias»), as páginas de cidade e de categoria, a home e o Feed. Sem isso, o título de uma ocorrência
//     removida ou anonimizada continuaria aparecendo nelas até o TTL.
//   • Nunca lança: uma falha de invalidação não pode derrubar a edição do dono (ela é registrada no log e o TTL cobre o pior caso).
import { revalidatePath, revalidateTag } from 'next/cache';
import { query } from '@/lib/db';
import { resetFeedCache } from '@/lib/feed/query';

/** TTL da página da ocorrência (segundos). Rede de segurança; a invalidação por evento é imediata. */
export const TTL_PAGINA_OBJETO = 300;

/** Etiqueta do dado da ocorrência no cache de dados do Next (usada pela busca do objeto em /objeto/[code]). */
export const tagDoObjeto = (code: string): string => `objeto:${code}`;

const CODIGO = /^[A-Za-z0-9_-]{3,64}$/;
export const codigoValido = (v: unknown): v is string => typeof v === 'string' && CODIGO.test(v);

/** Caminhos de listas que mostram ocorrências (padrões de rota dinâmica: invalida todas as páginas daquela rota). */
export const CAMINHOS_DE_LISTAS: ReadonlyArray<readonly [string, 'page' | undefined]> = [
  ['/objeto/[code]', 'page'],
  ['/achados-perdidos/[cidade]', 'page'],
  ['/achados-perdidos/[cidade]/[categoria]', 'page'],
  ['/feed/[[...slug]]', 'page'],
  ['/', undefined],
];

/**
 * Invalida o cache da(s) ocorrência(s) e das listas que as mostram. Chamar DEPOIS de gravar no banco.
 * `codes`: código(s) (`qr_code`) da(s) ocorrência(s) alterada(s); sem código (rotina em lote), só as listas e todas as páginas de ocorrência.
 */
export function invalidarOcorrencia(codes?: string | null | ReadonlyArray<string | null | undefined>): void {
  const lista = (Array.isArray(codes) ? codes : [codes]).filter(codigoValido);
  const unicos = Array.from(new Set(lista));
  try {
    for (const code of unicos) {
      revalidateTag(tagDoObjeto(code));
      revalidatePath(`/objeto/${code}`);
    }
    for (const [caminho, tipo] of CAMINHOS_DE_LISTAS) {
      if (tipo) revalidatePath(caminho, tipo); else revalidatePath(caminho);
    }
    // O Feed também guarda as linhas na memória de cada instância por 2 minutos; aqui só dá para limpar a desta instância (limite conhecido: outras instâncias
    // podem mostrar a lista antiga por até 2 minutos; a página do objeto, cidade, categoria e home não têm esse limite).
    resetFeedCache();
  } catch (e) {
    console.error('[cacheObjeto] falha ao invalidar o cache (o TTL cobre o pior caso):', e instanceof Error ? e.message : e);
  }
}

/** Códigos (`qr_code`) das ocorrências pelos ids. Chamar ANTES de apagar. Nunca lança (lista vazia se falhar). */
export async function codigosDasOcorrencias(ids: ReadonlyArray<string>): Promise<string[]> {
  const limpos = ids.filter((i) => typeof i === 'string' && /^[0-9a-f-]{32,36}$/i.test(i));
  if (limpos.length === 0) return [];
  try {
    const r = await query(`SELECT qr_code FROM objects WHERE id = ANY($1::uuid[]) AND qr_code IS NOT NULL`, [limpos]);
    return (r.rows as Array<{ qr_code: string }>).map((x) => x.qr_code).filter(codigoValido);
  } catch (e) {
    console.error('[cacheObjeto] não consegui ler o código da ocorrência:', e instanceof Error ? e.message : e);
    return [];
  }
}
