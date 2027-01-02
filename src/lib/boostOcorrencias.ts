// Ocorrências que o seletor de Boost da tela «Plano» oferece: as do próprio usuário, perdidas ou roubadas, e só as do Brasil.
// A rota devolve `{ items, total, page, size, pages }`. Resposta com erro ou em outro formato é ERRO, nunca «lista vazia».
import { ocorrenciaForaDoBrasil, type LocalDaOcorrencia } from '@/lib/regiaoBoost';
import { boostPermitidoParaStatus } from '@/lib/boostStatus';

export interface OcorrenciaDoBoost extends LocalDaOcorrencia {
  id: string;
  title: string;
  status: string;
  category: string;
}

const POR_PAGINA = 100; // o máximo que a rota aceita
const MAX_PAGINAS = 10;

export async function carregarOcorrenciasParaBoost(token: string, buscar: typeof fetch = fetch) {
  const todas: OcorrenciaDoBoost[] = [];
  let paginas = 1;
  for (let pagina = 1; pagina <= Math.min(paginas, MAX_PAGINAS); pagina++) {
    const res = await buscar(`/api/v1/objects?size=${POR_PAGINA}&page=${pagina}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`lista de ocorrências: ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data?.items)) throw new Error('lista de ocorrências: resposta inesperada');
    todas.push(...data.items);
    paginas = Number(data.pages) || 1;
  }
  const ativas = todas.filter((o) => boostPermitidoParaStatus(o.status));
  // Fora do Brasil não há Boost: a ocorrência não é oferecida (o servidor também recusa).
  const ocorrencias = ativas.filter((o) => !ocorrenciaForaDoBrasil(o));
  return { ocorrencias, soForaDoBrasil: ativas.length > 0 && ocorrencias.length === 0 };
}
