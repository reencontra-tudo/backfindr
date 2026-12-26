-- Programa de Colaboradores (decisões de 07 e 20/12/2026): estados «fila» (espera por uma das 10 vagas) e «encerrado» (encerrado sem fraude, saldo mantido),
-- ordem da fila (`fila_desde`) e marcador explícito de conta de teste (`teste`, não depende do prefixo do @nome; não conta nas vagas).
-- Aditiva: a regra de estados só ACEITA MAIS valores; nenhuma linha existente muda (todas ficam com teste = FALSE e sem fila).
ALTER TABLE colaboradores ADD COLUMN IF NOT EXISTS fila_desde TIMESTAMPTZ;
ALTER TABLE colaboradores ADD COLUMN IF NOT EXISTS teste BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT conname FROM pg_constraint WHERE conrelid = 'colaboradores'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ~ '\mestado\M' LOOP
    EXECUTE format('ALTER TABLE colaboradores DROP CONSTRAINT %I', r.conname);
  END LOOP;
  ALTER TABLE colaboradores ADD CONSTRAINT colaboradores_estado_check CHECK (estado IN ('ativo','suspenso','excluido','saiu','fila','encerrado'));
END $$;

CREATE INDEX IF NOT EXISTS idx_colaboradores_fila ON colaboradores (fila_desde) WHERE estado = 'fila';

-- COMO DESFAZER (só depois de voltar o código). Recusa rodar se houver alguém em «fila» ou «encerrado»: antes, o responsável decide o destino de cada um
-- (SELECT id, slug, estado, fila_desde FROM colaboradores WHERE estado IN ('fila','encerrado')). Perde a marcação de conta de teste e a ordem da fila.
-- DESFAZER:INICIO
-- DO $$
-- BEGIN
--   IF EXISTS (SELECT 1 FROM colaboradores WHERE estado IN ('fila','encerrado')) THEN
--     RAISE EXCEPTION 'há colaboradores em fila ou encerrado: decida o destino deles antes de desfazer';
--   END IF;
--   ALTER TABLE colaboradores DROP CONSTRAINT IF EXISTS colaboradores_estado_check;
--   ALTER TABLE colaboradores ADD CONSTRAINT colaboradores_estado_check CHECK (estado IN ('ativo','suspenso','excluido','saiu'));
--   DROP INDEX IF EXISTS idx_colaboradores_fila;
--   ALTER TABLE colaboradores DROP COLUMN IF EXISTS fila_desde, DROP COLUMN IF EXISTS teste;
-- END $$;
-- DESFAZER:FIM
