// /flow/protect → /auth/register → formulário de ocorrência: o formulário só conhece os valores de categoria do banco («phone», não «celular»).
// Correção MÍNIMA (19/12/2026): só o celular é traduzido. Os demais itens do fluxo seguem exatamente como estavam (fora do escopo desta entrega).
export const CATEGORIA_DO_FORMULARIO_POR_ITEM: Readonly<Record<string, string>> = { celular: 'phone' };

/** Valor de `prefill_category` para o item escolhido no /flow/protect. */
export const categoriaDoFormulario = (item: string): string => CATEGORIA_DO_FORMULARIO_POR_ITEM[item] ?? item;

/** `?item=celular` no endereço do /flow/protect já deixa o celular marcado (usado pelas páginas /furtos-e-roubos). Só aceita valores conhecidos. */
export function itemPreselecionado(search: string, validos: readonly string[]): string | null {
  const v = new URLSearchParams(search).get('item');
  return v && validos.includes(v) ? v : null;
}
