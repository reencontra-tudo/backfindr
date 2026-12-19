-- Migration 032 -- IMEI do aparelho: valor cifrado + hash para match interno, matches por IMEI e marcas de disputa.
--
-- NÃO APLICADA: entregue no PR, para autorização antes de rodar no SQL Editor.
-- Aditiva (só cria 3 tabelas novas; não altera nenhuma tabela nem linha existente) e reversível (reversão no fim).
-- O código só usa estas tabelas com os segredos IMEI_CHAVE_CIFRAGEM e IMEI_HASH_SECRET definidos; o match só roda com IMEI_MATCH_ATIVO=1 (além de MATCHING_ATIVO e MENSAGENS_ATIVO).
--
-- `object_imeis`: até 2 IMEIs por objeto (posicao 1 e 2). `imei_hash` = HMAC-SHA256 (hex) com segredo de ambiente; `imei_cifrado` = AES-256-GCM com chave de ambiente.
--   O IMEI nunca fica em texto aberto aqui, e só o titular o vê (decifrado no servidor). Exclusão do objeto ou da conta apaga as linhas (ON DELETE CASCADE).
-- `imei_matches`: um par (perdido/roubado × achado) já avaliado pelo IMEI, com a conversa criada. Não guarda IMEI nem hash. Garante que o par não se repete.
-- `imei_disputas`: marca interna para o admin quando o mesmo IMEI aparece em OUTRA conta sem ser um par perdido×achado. Ninguém é avisado; guarda só ids e o hash.
--
-- RLS ligado, sem política para o público e com grants de anon/authenticated revogados: a aplicação usa a conexão direta do servidor.

CREATE TABLE IF NOT EXISTS object_imeis (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id    UUID NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  posicao      SMALLINT NOT NULL CHECK (posicao IN (1, 2)),
  imei_hash    TEXT NOT NULL CHECK (char_length(imei_hash) = 64),
  imei_cifrado TEXT NOT NULL,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (object_id, posicao),
  UNIQUE (object_id, imei_hash)
);
CREATE INDEX IF NOT EXISTS idx_object_imeis_hash ON object_imeis (imei_hash);
CREATE INDEX IF NOT EXISTS idx_object_imeis_user_criado ON object_imeis (user_id, criado_em);

CREATE TABLE IF NOT EXISTS imei_matches (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lost_object_id   UUID NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  found_object_id  UUID NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  conversa_id      UUID REFERENCES conversas(id) ON DELETE SET NULL,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lost_object_id, found_object_id)
);

CREATE TABLE IF NOT EXISTS imei_disputas (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  imei_hash        TEXT NOT NULL,
  object_id        UUID NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  outro_object_id  UUID NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  user_id          UUID REFERENCES users(id) ON DELETE SET NULL,
  outro_user_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  estado           TEXT NOT NULL DEFAULT 'aberta' CHECK (estado IN ('aberta', 'revisada')),
  criada_em        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revisada_em      TIMESTAMPTZ,
  UNIQUE (object_id, outro_object_id)
);
CREATE INDEX IF NOT EXISTS idx_imei_disputas_estado ON imei_disputas (estado, criada_em);

ALTER TABLE object_imeis ENABLE ROW LEVEL SECURITY;
ALTER TABLE imei_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE imei_disputas ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE object_imeis, imei_matches, imei_disputas FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE object_imeis, imei_matches, imei_disputas FROM authenticated';
  END IF;
END $$;

-- Reversão (as tabelas são novas; ao removê-las o código volta a funcionar sem IMEI, e o valor antigo continua em objects.category_fields até a limpeza opcional):
--   DROP TABLE IF EXISTS imei_disputas;
--   DROP TABLE IF EXISTS imei_matches;
--   DROP TABLE IF EXISTS object_imeis;
