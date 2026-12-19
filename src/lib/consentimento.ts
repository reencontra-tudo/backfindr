// Consentimento para ferramentas de medição NÃO essenciais (GA4, Meta Pixel, Microsoft Clarity, PostHog).
// Ligado por NEXT_PUBLIC_CONSENTIMENTO_ATIVO=1 (fixado no build). DESLIGADO (padrão), nada muda: as ferramentas carregam como sempre.
// Ligado: nenhuma carrega antes de «Aceitar»; «Recusar» mantém todas desligadas. A escolha fica só neste navegador (localStorage).
// Cookies e dados ESSENCIAIS (login, sessão) não dependem desta escolha.

export type EscolhaConsentimento = 'aceito' | 'recusado';
export const CHAVE_CONSENTIMENTO = 'bf_consent_v1';
export const EVENTO_CONSENTIMENTO = 'bf-consent-change';

export const consentimentoAtivo = (): boolean => process.env.NEXT_PUBLIC_CONSENTIMENTO_ATIVO === '1';

type Armazem = Pick<Storage, 'getItem' | 'setItem'>;

export function lerEscolha(armazem?: Armazem | null): EscolhaConsentimento | null {
  try {
    const a = armazem ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const v = a?.getItem(CHAVE_CONSENTIMENTO);
    return v === 'aceito' || v === 'recusado' ? v : null;
  } catch { return null; }
}

export function gravarEscolha(v: EscolhaConsentimento, armazem?: Armazem | null): void {
  try {
    const a = armazem ?? (typeof window !== 'undefined' ? window.localStorage : null);
    a?.setItem(CHAVE_CONSENTIMENTO, v);
  } catch { /* sem armazenamento: vale só nesta página */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_CONSENTIMENTO, { detail: v }));
}

/** Regra única: com o consentimento DESLIGADO a medição é permitida (comportamento de hoje); ligado, só com «aceito». */
export function medicaoPermitida(ativo: boolean, escolha: EscolhaConsentimento | null): boolean {
  return !ativo || escolha === 'aceito';
}
