-- Migration 034 -- Registro do aceite da compra do Boost (aviso de «sem reembolso depois do pagamento»).
--
-- NÃO APLICADA: preparada no PR do aviso do Boost para autorização do Marcos. Aplicar ANTES de ligar BOOST_ACEITE_ATIVO=1:
-- com a chave ligada e a tabela ausente, a compra é bloqueada de propósito (sem registro do aceite não se cobra). Com a chave desligada nada usa a tabela.
-- Aditiva (tabela nova; não altera nenhuma existente) e reversível (reversão no fim). Sem chave estrangeira de propósito: o registro de prova
-- sobrevive a mudanças nas tabelas de usuário e objeto.
--
-- aviso_versao : «AAAA-MM-DD:boost» (versão dos textos legais + aviso do Boost exibido).
-- boost_tipo   : '7d' | '30d' | 'alert'.   plano_dias : 7 ou 30.
-- aceito_em    : data e hora em que o servidor recebeu o aceite (antes de criar a preferência de pagamento).
-- preference_id: id da preferência de pagamento criada em seguida (nulo se a criação falhou: aceite sem compra).

CREATE TABLE IF NOT EXISTS boost_aceites (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID,
  object_id     UUID,
  boost_tipo    TEXT,
  plano_dias    INTEGER,
  aviso_versao  TEXT,
  aceito_em     TIMESTAMPTZ DEFAULT NOW(),
  preference_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_boost_aceites_user ON boost_aceites (user_id, aceito_em);

-- Reversão (tabela nova; o código volta ao fluxo atual com a chave desligada):
--   DROP TABLE IF EXISTS boost_aceites;
