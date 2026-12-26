// ─── Aviso de objeto parecido (POST /api/v1/objects) ─────────────────────────
// Procura, entre os objetos do PRÓPRIO usuário e na MESMA categoria, algum que
// pareça com o que está sendo registrado. É só um aviso: quem decide é o
// usuário (confirm_duplicate: true cria mesmo assim). Nunca vira constraint.
//
// Parecido = descrição igual (trim + minúsculas, não vazia)
//         OU título parecido (pg_trgm >= SIMILAR_TITLE_THRESHOLD)
//         OU descrição parecida (pg_trgm >= SIMILAR_DESCRIPTION_THRESHOLD; as duas com pelo menos SIMILAR_MIN_DESCRIPTION_CHARS caracteres)
//         OU título de um × descrição do outro parecidos (a pessoa escreve o mesmo texto num campo e no outro).
// Todas as comparações de texto passam pelo mesmo dicionário curto de SINÔNIMOS (pulseira = bracelete etc.) aplicado dos dois lados.
// O pg_trgm já ignora maiúsculas/minúsculas e pontuação ao montar os trigramas.
//
// Etapa 1 (25/12/2026 em diante): a descrição parecida e os sinônimos entram porque um caso real escapou («Bracelete de pedras naturais» e
// «Pulseira de pedras naturais e dourado», mesma pessoa, mesma categoria: título 0,42 de similaridade, descrição 0,74).

export const SIMILAR_OBJECT_ERROR = 'SIMILAR_OBJECT_FOUND';
export const SIMILAR_TITLE_THRESHOLD = 0.6;
export const SIMILAR_DESCRIPTION_THRESHOLD = 0.6;
/** Descrição curta demais («ok», «perdi») não serve de prova de duplicata. */
export const SIMILAR_MIN_DESCRIPTION_CHARS = 10;
export const SIMILAR_MAX_RESULTS = 3;

/**
 * Sinônimos tratados como a MESMA palavra só para comparar (nada é gravado nem mostrado trocado). Lista curta e conservadora, de propósito:
 * só pares que, na mesma categoria e na mesma pessoa, quase sempre são o mesmo objeto. Chave = palavra trocada, valor = palavra canônica.
 * Para acrescentar um par, inclua aqui E um caso em tests/objects-similar.test.ts.
 */
export const SINONIMOS_DO_AVISO: Readonly<Record<string, string>> = {
  bracelete: 'pulseira', braceletes: 'pulseiras',
  smartphone: 'celular', smartphones: 'celulares',
  bike: 'bicicleta', bikes: 'bicicletas',
  óculos: 'oculos',
  cão: 'cachorro', cães: 'cachorros',
  laptop: 'notebook', laptops: 'notebooks',
};

/** Expressão SQL que devolve `expr` em minúsculas e com os sinônimos trocados (chaves e valores são constantes do código, nunca dado do usuário). */
export function sqlComSinonimos(expr: string): string {
  return Object.entries(SINONIMOS_DO_AVISO).reduce(
    (acc, [de, para]) => `regexp_replace(${acc}, '\\m${de}\\M', '${para}', 'g')`,
    `lower(${expr})`,
  );
}

export interface SimilarObject {
  id: string;
  title: string;
  description: string | null;
  status: string;
  created_at: string;
}

type QueryFn = (text: string, params?: any[]) => Promise<{ rows: any[] }>;

export function normalizeDescription(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export async function findSimilarObjects(
  queryFn: QueryFn,
  input: { userId: string; category: string; title: string; description?: unknown },
): Promise<SimilarObject[]> {
  const description = normalizeDescription(input.description);
  const descricaoTexto = typeof input.description === 'string' ? input.description.trim() : '';

  const tituloBD = sqlComSinonimos('title');
  const descBD = sqlComSinonimos(`coalesce(description, '')`);
  const tituloNovo = sqlComSinonimos('$4::text');
  const descNova = sqlComSinonimos('$7::text');

  // Sempre filtrado por user_id (índice idx_objects_user_id): nunca expõe objetos
  // de outros usuários. similarity() em WHERE não usa o GIN idx_objects_title_trgm,
  // mas o conjunto já vem reduzido ao dono do objeto.
  const result = await queryFn(
    `SELECT id, title, description, status, created_at
       FROM objects
      WHERE user_id = $1
        AND category = $2
        AND status != 'deleted'
        AND (
          ($3 <> '' AND lower(btrim(description, E' \\t\\r\\n')) = $3)
          OR similarity(${tituloBD}, ${tituloNovo}) >= $5
          OR (char_length($7::text) >= $9 AND char_length(btrim(coalesce(description, ''))) >= $9
              AND similarity(${descBD}, ${descNova}) >= $8)
          OR (char_length($7::text) >= $9 AND similarity(${tituloBD}, ${descNova}) >= $8)
          OR (char_length(btrim(coalesce(description, ''))) >= $9 AND similarity(${descBD}, ${tituloNovo}) >= $8)
        )
      ORDER BY created_at DESC
      LIMIT $6`,
    [input.userId, input.category, description, input.title.trim(), SIMILAR_TITLE_THRESHOLD, SIMILAR_MAX_RESULTS,
      descricaoTexto, SIMILAR_DESCRIPTION_THRESHOLD, SIMILAR_MIN_DESCRIPTION_CHARS],
  );

  return result.rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? null,
    status: row.status,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  }));
}
