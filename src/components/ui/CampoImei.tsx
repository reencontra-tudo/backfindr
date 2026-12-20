'use client';
// Campo próprio do IMEI (celular e eletrônico), FORA do bloco recolhível de campos opcionais. Opcional, até 2 valores (dois chips).
// Privacidade: o valor não vai para analytics (PostHog: ph-no-capture + data-ph-no-capture; Clarity: data-clarity-mask), não tem `name` nem autocompletar e nunca aparece em texto de tela, erro ou toast.
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { normalizarImei, MAX_IMEIS_POR_APARELHO } from '@/lib/imei/normalizar';
import { AVISO_IMEI_ACHADO, AVISO_IMEI_PROPRIETARIO } from '@/lib/legal/avisosImei';

export const imeisInvalidos = (valores: string[]): boolean => valores.some((v) => v.trim() !== '' && !normalizarImei(v));

interface Props { categoria: string; status?: string; valores: string[]; onChange: (v: string[]) => void }

const CATEGORIAS = new Set(['phone', 'electronics']);

export default function CampoImei({ categoria, status, valores, onChange }: Props) {
  const [config, setConfig] = useState<{ disponivel: boolean; match: boolean } | null>(null);
  useEffect(() => { api.get('/imei/config').then(({ data }) => setConfig({ disponivel: data?.disponivel === true, match: data?.match === true })).catch(() => setConfig({ disponivel: false, match: false })); }, []);
  if (!CATEGORIAS.has(categoria) || !config?.disponivel) return null;

  const lista = valores.length ? valores : [''];
  const set = (i: number, v: string) => onChange(lista.map((x, k) => (k === i ? v.replace(/[^\d\s\-./]/g, '').slice(0, 20) : x)));
  const achado = status === 'found';
  return (
    <div className="pt-2 border-t border-surface-border space-y-2" data-campo-imei>
      <label className="block text-sm font-medium text-slate-300">
        {achado ? 'IMEI do aparelho que você achou' : 'IMEI do aparelho'} <span className="text-slate-500 font-normal">(opcional)</span>
      </label>
      {lista.map((v, i) => {
        const ruim = v.trim() !== '' && !normalizarImei(v);
        return (
          <div key={i}>
            <input
              type="text" inputMode="numeric" autoComplete="off" autoCorrect="off" spellCheck={false}
              placeholder={i === 0 ? '15 dígitos (disque *#06#)' : 'IMEI do 2º chip'}
              value={v} onChange={(e) => set(i, e.target.value)}
              className={`input-field ph-no-capture ${ruim ? 'border-red-500/60' : ''}`}
              data-ph-no-capture="true" data-clarity-mask="True" aria-label={i === 0 ? 'IMEI' : 'IMEI do segundo chip'}
            />
            {ruim && <p className="text-xs text-red-400 mt-1">IMEI inválido. Confira os 15 dígitos.</p>}
          </div>
        );
      })}
      {lista.length < MAX_IMEIS_POR_APARELHO && lista[0]?.trim() !== '' && (
        <button type="button" onClick={() => onChange([...lista, ''])} className="text-xs text-brand-400 hover:text-brand-300">+ Adicionar o IMEI do 2º chip</button>
      )}
      <p className="text-xs text-slate-500 leading-relaxed" data-aviso-imei={achado ? 'achado' : 'proprietario'}>{achado ? AVISO_IMEI_ACHADO : AVISO_IMEI_PROPRIETARIO}</p>
      <p className="text-xs text-slate-500 leading-relaxed">
        Disque *#06# no aparelho ou veja a caixa ou a nota fiscal.
        {config.match ? ' Se o mesmo IMEI for cadastrado como achado, o Backfindr avisa o dono, que decide se quer conversar.' : ''}
        {' '}<a href="/privacy#imei" className="underline" target="_blank" rel="noopener">Política de Privacidade</a>
      </p>
    </div>
  );
}
