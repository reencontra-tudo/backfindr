// Programa de Colaboradores: limite de colaboradores ativos e fila por ordem de chegada (decisões de 07 e 20/12/2026). SOMENTE SERVIDOR.
// Ocupa vaga quem está «ativo» e não é a página própria (`interno`) nem conta de teste (`teste`). Suspenso, fora e na fila não ocupam.
// Toda função aqui roda DENTRO de uma transação já aberta pelo chamador; `travarVagas` impede que duas pessoas peguem a mesma vaga.
import type { Transacao } from './comissao';
import { auditar } from './auditoria';

export const LIMITE_ATIVOS = 10;

export async function travarVagas(tx: Transacao): Promise<void> {
  await tx.query(`SELECT pg_advisory_xact_lock(hashtext('colaboradores:vagas'))`);
}

export async function vagasOcupadas(tx: Transacao): Promise<number> {
  const r = await tx.query(`SELECT COUNT(*)::int AS n FROM colaboradores WHERE estado = 'ativo' AND interno = FALSE AND teste = FALSE`);
  return Number(r.rows[0]?.n ?? 0);
}

/** Vaga aberta: o primeiro da fila entra, e assim por diante até encher. `ator` = quem causou a abertura (vai para a auditoria). */
export async function chamarFila(tx: Transacao, ator: string): Promise<string[]> {
  const chamados: string[] = [];
  while (await vagasOcupadas(tx) < LIMITE_ATIVOS) {
    const p = await tx.query(`SELECT id FROM colaboradores WHERE estado = 'fila' ORDER BY fila_desde ASC, criado_em ASC LIMIT 1 FOR UPDATE`);
    if (p.rows.length === 0) break;
    const id = String(p.rows[0].id);
    await tx.query(`UPDATE colaboradores SET estado = 'ativo', fila_desde = NULL, atualizado_em = now() WHERE id = $1`, [id]);
    await auditar(tx, { ator, acao: 'colaborador_chamado_da_fila', alvoTipo: 'colaborador', alvoId: id, antes: { estado: 'fila' }, depois: { estado: 'ativo' } });
    chamados.push(id);
  }
  return chamados;
}

/** Entrada ou volta: «ativo» se há vaga E ninguém esperando (depois de chamar quem estiver na fila); senão «fila», no fim. */
export async function estadoDeQuemChega(tx: Transacao, ator: string): Promise<'ativo' | 'fila'> {
  await chamarFila(tx, ator);
  if (await vagasOcupadas(tx) >= LIMITE_ATIVOS) return 'fila';
  const f = await tx.query(`SELECT 1 FROM colaboradores WHERE estado = 'fila' LIMIT 1`);
  return f.rows.length > 0 ? 'fila' : 'ativo';
}
