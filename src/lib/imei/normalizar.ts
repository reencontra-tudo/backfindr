// IMEI: normalização e validação (SOMENTE regra de formato; nada aqui grava, loga ou envia o valor).
// Aceita 15 dígitos com dígito verificador (Luhn). Separadores comuns (espaço, hífen, barra, ponto) são ignorados; qualquer outro caractere recusa.
export const MAX_IMEIS_POR_APARELHO = 2;               // dois chips
export const CATEGORIAS_COM_IMEI: ReadonlySet<string> = new Set(['phone', 'electronics']);

/** Dígito verificador de Luhn sobre uma cadeia só de dígitos. */
export function luhnValido(digitos: string): boolean {
  if (!/^\d+$/.test(digitos)) return false;
  let soma = 0;
  for (let i = 0; i < digitos.length; i++) {
    let d = Number(digitos[digitos.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    soma += d;
  }
  return soma % 10 === 0;
}

/** Devolve os 15 dígitos ou null (formato, tamanho ou Luhn inválidos). */
export function normalizarImei(bruto: unknown): string | null {
  if (typeof bruto !== 'string' && typeof bruto !== 'number') return null;
  const t = String(bruto).trim();
  if (!t || /[^\d\s\-./]/.test(t)) return null;
  const d = t.replace(/[\s\-./]/g, '');
  return /^\d{15}$/.test(d) && luhnValido(d) ? d : null;
}

export type ResultadoImeis = { ok: true; imeis: string[] } | { ok: false; erro: string };
const MSG_INVALIDO = 'IMEI inválido. Confira os 15 dígitos (disque *#06#) e tente de novo.';

/** Lista informada (texto, vetor ou nulo): ignora vazios, valida cada um, tira repetidos e limita a 2. Mensagens nunca repetem o valor digitado. */
export function validarListaImeis(bruto: unknown): ResultadoImeis {
  if (bruto === undefined || bruto === null || bruto === '') return { ok: true, imeis: [] };
  const lista = Array.isArray(bruto) ? bruto : [bruto];
  const vistos: string[] = [];
  for (const item of lista) {
    if (item === undefined || item === null || (typeof item === 'string' && item.trim() === '')) continue;
    const n = normalizarImei(item);
    if (!n) return { ok: false, erro: MSG_INVALIDO };
    if (!vistos.includes(n)) vistos.push(n);
  }
  if (vistos.length > MAX_IMEIS_POR_APARELHO) return { ok: false, erro: 'Informe no máximo 2 IMEIs por aparelho (um para cada chip).' };
  return { ok: true, imeis: vistos };
}
