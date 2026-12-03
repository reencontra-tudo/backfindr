// Lista de ocorrências com link para /objeto/<código>. Componente SEM estado e SEM efeitos: vira HTML no servidor (é isso que o Google lê).
// Sem contagem e sem total: a lista nunca diz quantas ocorrências existem. Lista vazia: não desenha nada (nada é inventado).
import Link from 'next/link';
import type { OcorrenciaLink } from '@/lib/ocorrenciasRegionais';

interface Props {
  titulo: string;
  itens: readonly OcorrenciaLink[];
  /** Frase curta abaixo do título (opcional). Sem número, sem promessa. */
  apoio?: string;
  /** Link opcional ao fim (ex.: página da cidade ou da categoria). */
  ligacao?: { href: string; texto: string } | null;
}

export default function OcorrenciasLista({ titulo, itens, apoio, ligacao }: Props) {
  if (!itens || itens.length === 0) return null;
  return (
    <section aria-label={titulo} data-ocorrencias-lista className="my-8">
      <h2 className="text-xl font-bold text-white mb-1">{titulo}</h2>
      {apoio ? <p className="text-sm text-white/55 mb-4">{apoio}</p> : <div className="mb-3" />}
      <ul className="space-y-2">
        {itens.map((o) => (
          <li key={o.code}>
            <Link
              href={`/objeto/${encodeURIComponent(o.code)}`}
              className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 hover:border-white/20 hover:bg-white/[0.06] transition-colors"
            >
              <span className="text-white font-medium">{o.titulo}</span>
              <span className="text-xs text-white/50">{o.statusRotulo} · {o.categoriaRotulo}</span>
            </Link>
          </li>
        ))}
      </ul>
      {ligacao ? (
        <p className="mt-4">
          <Link href={ligacao.href} className="text-sm font-semibold text-teal-400 hover:underline">{ligacao.texto}</Link>
        </p>
      ) : null}
    </section>
  );
}
