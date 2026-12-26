// Programa de Colaboradores (E6): dados do painel do colaborador. SOMENTE SERVIDOR.
// O colaborador vê APENAS um resumo das ocorrências cadastradas pelo seu link, para conferir a divulgação (regra do fundador de 07/12/2026):
// tipo, categoria, bairro ou cidade, data, situação e se houve «ampliar alcance». NUNCA vê título, descrição, foto, código, nome, e-mail,
// telefone, local exato nem identificador de quem cadastrou (POLÍTICA §7).
import { maskPersonNames } from '@/lib/privacy/maskPersonNames';
import { feedCategoryKey, FEED_CATEGORY_LABELS } from '@/lib/feed/category';
import { STATUS_LABELS } from '@/lib/feed/time';
import { parseLocation, NO_LOCATION_LABEL } from '@/lib/feed/location';
import { ocorrenciaForaDoBrasil } from '@/lib/regiaoBoost';
import { saldoDoColaborador, type Consulta, type Saldo } from './comissao';
import { lerDadosPagamento, listarSaques, saldoVisivel, saqueAtivo, saqueMinimoCentavos, type DadosPagamentoMascarados } from './saque';

export interface OcorrenciaDoColaborador {
  /** Perdido, Achado ou Roubado. `null` quando a situação mudou (devolvida, arquivada): o tipo original não é guardado. */
  tipo_label: string | null;
  category_label: string;
  location_label: string;
  created_at: string;
  situacao_label: string;
  /** Houve «ampliar alcance» alguma vez nesta ocorrência. */
  ampliou_alcance: boolean;
}

/** Campos FIXOS: nada além disto sai daqui (os testes conferem a lista). */
export const CAMPOS_DA_OCORRENCIA = ['tipo_label', 'category_label', 'location_label', 'created_at', 'situacao_label', 'ampliou_alcance'] as const;

const SITUACAO_ENCERRADA: Record<string, string> = { archived: 'Arquivada', returned: 'Devolvida', protected: 'Protegido' };

export async function ocorrenciasDoColaborador(consulta: Consulta, colaboradorId: string, limite = 50): Promise<OcorrenciaDoColaborador[]> {
  const r = await consulta(
    `SELECT o.status, o.category, o.type, o.location, o.latitude, o.longitude, o.created_at,
            (o.is_public IS NOT FALSE AND COALESCE(o.is_legacy, false) = false AND o.status IN ('lost','found','stolen')) AS visivel,
            (COALESCE(o.is_boosted, false) OR EXISTS (SELECT 1 FROM boosts b WHERE b.object_id = o.id AND b.status <> 'pending')) AS ampliou
       FROM objects o WHERE o.colaborador_id = $1 AND o.status <> 'deleted' ORDER BY o.created_at DESC LIMIT $2`,
    [colaboradorId, Math.min(Math.max(limite, 1), 100)],
  );
  return r.rows.map((x) => {
    const cat = feedCategoryKey((x.category ?? x.type) as string | null);
    const status = String(x.status);
    const noAr = x.visivel === true && !ocorrenciaForaDoBrasil(x);
    return {
      tipo_label: (STATUS_LABELS as Record<string, string>)[status] ?? null,
      category_label: FEED_CATEGORY_LABELS[cat],
      location_label: maskPersonNames(parseLocation(x.location as string | null).label) || NO_LOCATION_LABEL,
      created_at: new Date(x.created_at as string).toISOString(),
      situacao_label: SITUACAO_ENCERRADA[status] ?? (noAr ? 'No ar' : 'Fora do Feed'),
      ampliou_alcance: x.ampliou === true,
    };
  });
}

export interface PainelDoColaborador {
  ocorrencias: OcorrenciaDoColaborador[];
  /** Só com COLABORADORES_SALDO=1; senão `null` e a tela mostra «Comissão em apuração». */
  saldo: Saldo | null;
  saque: { ativo: boolean; minimoCentavos: number; prazoDiasUteis: number; dadosPagamento: DadosPagamentoMascarados | null; pedidos: Array<Record<string, unknown>> } | null;
}

export async function painelDoColaborador(consulta: Consulta, colaboradorId: string, env: Record<string, string | undefined> = process.env): Promise<PainelDoColaborador> {
  const ocorrencias = await ocorrenciasDoColaborador(consulta, colaboradorId);
  const saldo = saldoVisivel(env) ? await saldoDoColaborador(consulta, colaboradorId) : null;
  const saque = saqueAtivo(env)
    ? { ativo: true, minimoCentavos: await saqueMinimoCentavos(consulta), prazoDiasUteis: 10, dadosPagamento: await lerDadosPagamento(consulta, colaboradorId), pedidos: await listarSaques(consulta, colaboradorId) }
    : null;
  return { ocorrencias, saldo, saque };
}
