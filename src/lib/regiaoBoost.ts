// Boost só no Brasil (decisão do fundador, 07/12/2026): para ocorrência COMPROVADAMENTE fora do Brasil o Boost fica suprimido e o uso é gratuito.
// O critério é a localização da OCORRÊNCIA. Localização desconhecida ou ambígua = tratar como Brasil (comportamento de sempre).
// Não há país gravado na ocorrência: a única prova usada são as coordenadas caírem fora de um retângulo folgado que contém todo o território
// brasileiro, ilhas oceânicas incluídas. Quem está num país vizinho DENTRO do retângulo (ex.: Bolívia, Paraguai) continua tratado como Brasil.
// Função pura, sem dependências: usada no servidor (que recusa a cobrança) e na tela (que não mostra a oferta).

export const MSG_BOOST_FORA_DO_BRASIL = 'O uso é gratuito nesta região por enquanto.';
export const CODIGO_BOOST_FORA_DO_BRASIL = 'BOOST_INDISPONIVEL_REGIAO';

const CAIXA_BRASIL = { latMin: -34.5, latMax: 6, lngMin: -74.5, lngMax: -28 };

export interface LocalDaOcorrencia {
  latitude?: unknown;
  longitude?: unknown;
  /** Texto do endereço, JSON `{lat,lng,address}` em texto (registros antigos) ou o objeto já montado pela API. */
  location?: unknown;
}

const numero = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string' || v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function lerLocation(location: unknown): { lat?: unknown; lng?: unknown; address?: unknown } {
  if (location && typeof location === 'object') return location as { lat?: unknown; lng?: unknown; address?: unknown };
  if (typeof location !== 'string') return {};
  try {
    const j = JSON.parse(location);
    if (j && typeof j === 'object') return j;
  } catch { /* é só o texto do endereço */ }
  return { address: location };
}

const dentroDoRetangulo = (lat: number, lng: number) =>
  lat >= CAIXA_BRASIL.latMin && lat <= CAIXA_BRASIL.latMax && lng >= CAIXA_BRASIL.lngMin && lng <= CAIXA_BRASIL.lngMax;

export function ocorrenciaForaDoBrasil(o: LocalDaOcorrencia | null | undefined): boolean {
  if (!o) return false;
  const loc = lerLocation(o.location);
  const temColunas = numero(o.latitude) !== null && numero(o.longitude) !== null;
  const lat = numero(temColunas ? o.latitude : loc.lat);
  const lng = numero(temColunas ? o.longitude : loc.lng);

  if (lat === null || lng === null) return false;                 // sem coordenadas: desconhecida
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;    // coordenada impossível
  if (Math.abs(lat) < 1 && Math.abs(lng) < 1) return false;       // (0, 0): valor de preenchimento, não um lugar
  if (dentroDoRetangulo(lat, lng)) return false;
  if (dentroDoRetangulo(lng, lat)) return false;                  // latitude e longitude trocadas: ambíguo
  // O endereço termina dizendo «Brasil» mas o ponto está fora: os dados se contradizem, então é ambíguo.
  const ultimo = typeof loc.address === 'string' ? loc.address.split(',').pop()?.trim().toLowerCase() : '';
  if (ultimo === 'brasil' || ultimo === 'brazil') return false;
  return true;
}
