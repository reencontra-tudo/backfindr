-- Programa de Colaboradores: elegibilidade declarada na inscrição (decisão de 20/12/2026): CPF (CIFRADO, mesmo padrão dos dados de pagamento, PIX_CHAVE_CIFRAGEM)
-- e declaração de que a conta de recebimento é no Brasil, com data e versão da Política aceita. Aditiva: não altera nem apaga nada que já existe.
-- Quem se inscreveu antes desta tabela fica sem linha aqui (nada é preenchido retroativamente).
CREATE TABLE IF NOT EXISTS colaborador_elegibilidade (
  colaborador_id   UUID PRIMARY KEY REFERENCES colaboradores(id) ON DELETE RESTRICT,
  cpf_cifrado      TEXT NOT NULL CHECK (cpf_cifrado LIKE 'v1:%'),
  conta_no_brasil  BOOLEAN NOT NULL CHECK (conta_no_brasil),
  politica_versao  TEXT NOT NULL CHECK (char_length(politica_versao) BETWEEN 4 AND 20),
  declarado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE colaborador_elegibilidade ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN EXECUTE 'REVOKE ALL ON TABLE colaborador_elegibilidade FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE 'REVOKE ALL ON TABLE colaborador_elegibilidade FROM authenticated'; END IF;
END $$;

-- COMO DESFAZER (só depois de voltar o código; apaga os CPFs guardados, então exporte antes se houver linhas):
-- DESFAZER:INICIO
-- DROP TABLE IF EXISTS colaborador_elegibilidade;
-- DESFAZER:FIM
