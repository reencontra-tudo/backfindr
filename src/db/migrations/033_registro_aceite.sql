-- Migration 033 -- Registro de aceite dos Termos/Política no cadastro e da versão do aviso do IMEI.
--
-- NÃO APLICADA: preparada no PR #235 para autorização do Marcos antes de rodar no SQL Editor. Nada depende dela para funcionar:
-- o código só grava estas colunas com ACEITE_REGISTRO_ATIVO=1 (desligado por padrão) e engole qualquer erro de coluna ausente.
-- Aditiva (só acrescenta colunas anuláveis, sem valor padrão: não reescreve a tabela) e reversível (reversão no fim).
-- Ordem: aplicar DEPOIS da 032 (a parte do IMEI só age se a tabela object_imeis existir).
--
-- users.termos_versao / politica_versao : versão (AAAA-MM-DD, `VERSAO_TEXTOS_LEGAIS`) dos Termos e da Política exibidos no cadastro por e-mail.
-- users.termos_aceitos_em                : data e hora do cadastro em que o aviso «Ao criar sua conta, você aceita os Termos de Uso» foi exibido.
-- object_imeis.aviso_versao              : «AAAA-MM-DD:proprietario» ou «AAAA-MM-DD:achado» (qual aviso estava ao lado do campo).
-- object_imeis.aviso_em                  : data e hora em que o IMEI foi gravado com esse aviso.
-- Contas antigas ficam com NULL (aceite anterior ao registro; não se inventa data).

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS termos_versao     TEXT,
  ADD COLUMN IF NOT EXISTS politica_versao   TEXT,
  ADD COLUMN IF NOT EXISTS termos_aceitos_em TIMESTAMPTZ;

DO $$
BEGIN
  IF to_regclass('public.object_imeis') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE object_imeis ADD COLUMN IF NOT EXISTS aviso_versao TEXT, ADD COLUMN IF NOT EXISTS aviso_em TIMESTAMPTZ';
  END IF;
END $$;

-- Reversão (as colunas são novas; o código volta a funcionar sem elas):
--   ALTER TABLE users DROP COLUMN IF EXISTS termos_versao, DROP COLUMN IF EXISTS politica_versao, DROP COLUMN IF EXISTS termos_aceitos_em;
--   ALTER TABLE object_imeis DROP COLUMN IF EXISTS aviso_versao, DROP COLUMN IF EXISTS aviso_em;
