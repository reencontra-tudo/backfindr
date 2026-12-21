// Trilha de auditoria do programa (só INSERT na tabela `auditoria`). Módulo próprio para evitar importação circular com o livro e com o admin.
import type { Transacao } from './comissao';

export async function auditar(tx: Transacao, a: { ator: string; acao: string; alvoTipo: string; alvoId: string; antes?: unknown; depois?: unknown; motivo?: string | null; /** Dono da conta, quando quem agiu foi um admin em impersonação. */ emNomeDe?: string }) {
  const depois = a.emNomeDe && a.emNomeDe !== a.ator ? { ...(a.depois as object | undefined), em_nome_de: a.emNomeDe } : a.depois;
  await tx.query(`INSERT INTO auditoria (ator_id, acao, alvo_tipo, alvo_id, antes, depois, motivo) VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7)`,
    [a.ator, a.acao, a.alvoTipo, a.alvoId, a.antes === undefined ? null : JSON.stringify(a.antes), depois === undefined ? null : JSON.stringify(depois), a.motivo ?? null]);
}
