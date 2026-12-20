'use client';
// Aviso destacado + caixa de aceite ANTES de pagar o Boost. A caixa nasce DESMARCADA; quem usa este componente só libera o botão de pagar com ela marcada.
// Só aparece com BOOST_ACEITE_ATIVO ligado no servidor (useBoostAceiteAtivo). Texto único em src/lib/legal/avisoBoost.ts.
import { useEffect, useState } from 'react';
import { TITULO_AVISO_BOOST, TEXTO_CAIXA_BOOST, textoAvisoBoost, NOME_PLANO, type PlanoBoost } from '@/lib/legal/avisoBoost';

export function useBoostAceiteAtivo(): [boolean, (v: boolean) => void] {
  const [ativo, setAtivo] = useState(false);
  useEffect(() => {
    let vivo = true;
    fetch('/api/v1/boost/config').then(r => r.json()).then(d => { if (vivo) setAtivo(Boolean(d?.data?.aceite ?? d?.aceite)); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  return [ativo, setAtivo];
}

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
