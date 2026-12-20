// IMEI em repouso: valor CIFRADO (AES-256-GCM, o mesmo mecanismo do Programa de Colaboradores) + HASH HMAC-SHA256 para busca e match. SOMENTE SERVIDOR.
// Dois segredos próprios, só no ambiente (Vercel), nunca no banco nem no código:
//   IMEI_CHAVE_CIFRAGEM — 32 bytes em base64 (mesmo formato de PIX_CHAVE_CIFRAGEM, mas chave DIFERENTE: separar chaves por finalidade).
//   IMEI_HASH_SECRET   — texto aleatório de 32 caracteres ou mais.
// Sem os dois, o módulo RECUSA gravar (nunca grava em claro) e a tela não mostra o campo. Nenhuma função aqui registra ou devolve o segredo.
import { createHmac } from 'node:crypto';
import { cifrar, decifrar, cifragemConfigurada, CifragemIndisponivel } from '@/lib/colaboradores/pagamento';

type Env = Record<string, string | undefined>;
const comoChaveDeCifra = (env: Env): Env => ({ PIX_CHAVE_CIFRAGEM: env.IMEI_CHAVE_CIFRAGEM });

export class ImeiIndisponivel extends Error { constructor() { super('IMEI_CHAVE_CIFRAGEM ou IMEI_HASH_SECRET ausente ou inválido'); this.name = 'ImeiIndisponivel'; } }

const segredoDeHash = (env: Env): string => {
  const s = env.IMEI_HASH_SECRET ?? '';
  if (s.length < 32) throw new ImeiIndisponivel();
  return s;
};

/** O servidor tem os dois segredos válidos? (o campo de IMEI só aparece e só grava quando sim) */
export function imeiArmazenamentoDisponivel(env: Env = process.env): boolean {
  try { segredoDeHash(env); return cifragemConfigurada(comoChaveDeCifra(env)); } catch { return false; }
}

/** HMAC-SHA256 (hex) do IMEI já normalizado. O mesmo IMEI sempre gera o mesmo hash; sem o segredo, o hash não se reverte nem se confere. */
export function hashDoImei(imei: string, env: Env = process.env): string {
  return createHmac('sha256', segredoDeHash(env)).update(`imei:v1:${imei}`).digest('hex');
}
export function cifrarImei(imei: string, env: Env = process.env): string {
  try { return cifrar(imei, comoChaveDeCifra(env)); } catch (e) { if (e instanceof CifragemIndisponivel) throw new ImeiIndisponivel(); throw e; }
}
export function decifrarImei(valor: string, env: Env = process.env): string {
  try { return decifrar(valor, comoChaveDeCifra(env)); } catch (e) { if (e instanceof CifragemIndisponivel) throw new ImeiIndisponivel(); throw e; }
}

/** Chaves de ligar o match por IMEI. Os TRÊS interruptores precisam estar em 1: o matching, a área de mensagens (é por ela que o aviso chega) e esta. */
export function imeiMatchAtivo(env: Env = process.env): boolean {
  return env.IMEI_MATCH_ATIVO === '1' && env.MATCHING_ATIVO === '1' && env.MENSAGENS_ATIVO === '1';
}
