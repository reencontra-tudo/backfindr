// Decide, NO SERVIDOR e na hora de renderizar, qual das duas versões do texto das páginas /furtos-e-roubos vai ao ar.
// A versão do IMEI só aparece quando o aviso por IMEI está de fato funcionando em produção: as três chaves ligadas E os dois segredos do IMEI presentes
// (sem eles o campo nem aparece no cadastro, e a página não pode prometer o que o cadastro não oferece). Qualquer outra combinação mostra a versão atual.
// Mesma regra de `imeiMatchAtivo` + `imeiArmazenamentoDisponivel` (src/lib/imei, PR do IMEI); duplicada aqui só para este PR não depender daquele; o teste confere os dois.
export function imeiNaPagina(env: Record<string, string | undefined> = process.env): boolean {
  return env.IMEI_MATCH_ATIVO === '1' && env.MATCHING_ATIVO === '1' && env.MENSAGENS_ATIVO === '1'
    && (env.IMEI_HASH_SECRET ?? '').length >= 32 && Buffer.from(env.IMEI_CHAVE_CIFRAGEM ?? '', 'base64').length === 32;
}
