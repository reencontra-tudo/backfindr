'use client';
// Aviso destacado + caixa de aceite ANTES de pagar o Boost. A caixa nasce DESMARCADA; quem usa este componente só libera o botão de pagar com ela marcada.
// Só aparece com BOOST_ACEITE_ATIVO ligado no servidor (useBoostConfig). Texto único em src/lib/legal/avisoBoost.ts.
import { useEffect, useState } from 'react';
import { TITULO_AVISO_BOOST, TEXTO_CAIXA_BOOST, textoAvisoBoost, NOME_PLANO, type PlanoBoost } from '@/lib/legal/avisoBoost';
import { rotuloValorPorDia, trintaSaiMaisBarato, ROTULO_MAIS_BARATO } from '@/lib/boostCopy';

export interface BoostConfig {
  aceite: boolean; alertaVenda: boolean; alertaProximidade: boolean;
  precos: Record<'7d' | '30d' | 'alert', number> | null;
}

/** Configuração pública do Boost. Valores iniciais = tudo desligado (nada novo aparece antes de o servidor responder). */
export function useBoostConfig(): BoostConfig & { setAceite: (v: boolean) => void } {
  const [cfg, setCfg] = useState<BoostConfig>({ aceite: false, alertaVenda: false, alertaProximidade: false, precos: null });
  useEffect(() => {
    let vivo = true;
    fetch('/api/v1/boost/config').then(r => r.json()).then(r => {
      const d = r?.data ?? r;
      if (vivo) setCfg({ aceite: Boolean(d?.aceite), alertaVenda: Boolean(d?.alerta_venda), alertaProximidade: Boolean(d?.alerta_proximidade), precos: d?.precos ?? null });
    }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  return { ...cfg, setAceite: (v: boolean) => setCfg(c => ({ ...c, aceite: v })) };
}

/** Valor por dia calculado dos preços lidos do servidor; nada aparece enquanto eles não chegam. */
export function valorDiaDoPlano(precos: BoostConfig['precos'], plano: PlanoBoost): string | null {
  if (!precos) return null;
  const dias = plano === '30d' ? 30 : 7;
  const p = precos[plano];
  return p > 0 ? rotuloValorPorDia(p, dias) : null;
}
export const trintaMaisBaratoNaTela = (precos: BoostConfig['precos']): boolean => Boolean(precos && trintaSaiMaisBarato(precos['7d'], precos['30d']));
export { ROTULO_MAIS_BARATO };

export default function BoostAviso({ plano, aceito, onChange }: { plano: PlanoBoost; aceito: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-left" data-testid="boost-aviso">
      <p className="text-amber-300 text-xs font-bold mb-1">{TITULO_AVISO_BOOST}: {NOME_PLANO[plano]}</p>
      <ul className="space-y-1 mb-3">
        {textoAvisoBoost(plano).map((t) => (
          <li key={t} className="text-slate-200 text-[11px] leading-relaxed">{t}</li>
        ))}
      </ul>
      <label className="flex items-start gap-2 cursor-pointer">
        <input type="checkbox" checked={aceito} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 flex-shrink-0" data-testid="boost-aceite" />
        <span className="text-slate-100 text-[11px] leading-relaxed">{TEXTO_CAIXA_BOOST}</span>
      </label>
    </div>
  );
}
