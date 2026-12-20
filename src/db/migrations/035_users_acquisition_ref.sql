-- 035: marcador curto de origem do cadastro (parâmetro ?ref= dos botões das nossas páginas, ex.: furtos-e-roubos).
-- Aditiva e anulável: nada existente muda. NÃO aplicada em produção (depende da decisão do Marcos).
-- Por que coluna nova e não utm_campaign: utm_* é o padrão de campanhas EXTERNAS; este marcador é de botões internos do site
-- e misturá-los falsearia os relatórios de campanha. Só guarda letras/números curtos (até 24), nunca URL nem dado pessoal.
-- Reversão: ALTER TABLE users DROP COLUMN IF EXISTS acquisition_ref;
ALTER TABLE users ADD COLUMN IF NOT EXISTS acquisition_ref VARCHAR(24);
COMMENT ON COLUMN users.acquisition_ref IS 'Marcador ?ref= do botão que levou ao cadastro (ex.: furtos-e-roubos). Só letras/números curtos.';
