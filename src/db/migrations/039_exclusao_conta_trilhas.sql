-- Migration 039 -- Excluir uma conta deixa de esbarrar nas trilhas imutáveis e na revisão de sinal público.
--
-- NÃO APLICADA: só com ordem escrita do Marcos e o backup do dia conferido.
--
-- Problema: `DELETE FROM users` falhava para quem aparece nestas colunas:
--   1. auditoria.ator_id                    FK ON DELETE SET NULL, mas a trilha recusa UPDATE (migration 030)
--   2. colaborador_lancamentos.criado_por   mesmo desenho: o livro recusa UPDATE (migration 028)
--   3. public_signal_evidence.reviewed_by   FK NO ACTION (migration 006)
--   4. signal_contact_attempts.contacted_by NOT NULL e FK NO ACTION (migration 016)
--
-- O que muda:
--   1 e 2: a chave estrangeira sai; a COLUNA e o VALOR ficam. Nenhuma linha é alterada e os gatilhos de imutabilidade não mudam.
--          Depois de excluída a conta, o id continua na trilha sem linha correspondente em `users`.
--   3:     a FK passa a ON DELETE SET NULL (a coluna aceita nulo e a tabela não tem gatilho).
--
--   4:     a chave estrangeira sai; a COLUNA e o VALOR ficam, como nas trilhas.
--
-- ORDEM: a rota GET /api/v1/admin/matches/[id]/contact-attempts (LEFT JOIN users) vai para produção ANTES desta migração.
--        Com o JOIN antigo, as tentativas registradas por uma conta excluída sumiriam da lista sem erro.
-- Nenhuma tela ou rotina de exclusão é criada.
--
-- Idempotente. Tudo numa transação; se não conseguir o bloqueio em 5 s, nada é aplicado.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE auditoria               DROP CONSTRAINT IF EXISTS auditoria_ator_id_fkey;
ALTER TABLE colaborador_lancamentos DROP CONSTRAINT IF EXISTS colaborador_lancamentos_criado_por_fkey;
ALTER TABLE signal_contact_attempts DROP CONSTRAINT IF EXISTS signal_contact_attempts_contacted_by_fkey;

ALTER TABLE public_signal_evidence  DROP CONSTRAINT IF EXISTS public_signal_evidence_reviewed_by_fkey;
ALTER TABLE public_signal_evidence  ADD CONSTRAINT public_signal_evidence_reviewed_by_fkey
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL;

COMMIT;

-- Verificação após aplicar (somente leitura):
--   select conname, confdeltype from pg_constraint where conname in
--     ('auditoria_ator_id_fkey','colaborador_lancamentos_criado_por_fkey','public_signal_evidence_reviewed_by_fkey');
--   -- esperado: só a linha de public_signal_evidence_reviewed_by_fkey, com confdeltype = 'n'
--   select conname from pg_constraint where contype = 'f' and conrelid = 'signal_contact_attempts'::regclass
--     and confrelid = 'users'::regclass;  -- 0 linhas
--   select tgname from pg_trigger where tgname in ('trg_auditoria_imutavel','trg_colaborador_lancamentos_imutavel');  -- 2 linhas
--
-- REVERSÃO (não altera nenhuma linha). Se alguma conta já tiver sido excluída, MANTER o LEFT JOIN na rota mesmo depois
-- de reverter o banco: os registros dela continuam sem linha em users e o JOIN antigo os esconderia.
-- NOT VALID: não confere as linhas antigas, que podem apontar para conta já excluída;
-- passa a conferir só as novas. A exclusão de quem aparece nas trilhas volta a falhar, como antes.
--   BEGIN;
--   SET LOCAL lock_timeout = '5s';
--   ALTER TABLE auditoria ADD CONSTRAINT auditoria_ator_id_fkey
--     FOREIGN KEY (ator_id) REFERENCES users(id) ON DELETE SET NULL NOT VALID;
--   ALTER TABLE colaborador_lancamentos ADD CONSTRAINT colaborador_lancamentos_criado_por_fkey
--     FOREIGN KEY (criado_por) REFERENCES users(id) ON DELETE SET NULL NOT VALID;
--   ALTER TABLE signal_contact_attempts ADD CONSTRAINT signal_contact_attempts_contacted_by_fkey
--     FOREIGN KEY (contacted_by) REFERENCES users(id) NOT VALID;
--   ALTER TABLE public_signal_evidence DROP CONSTRAINT IF EXISTS public_signal_evidence_reviewed_by_fkey;
--   ALTER TABLE public_signal_evidence ADD CONSTRAINT public_signal_evidence_reviewed_by_fkey
--     FOREIGN KEY (reviewed_by) REFERENCES users(id);
--   COMMIT;
--   Não há como desfazer uma exclusão de conta feita depois de aplicar: para isso, só o backup.
