-- Migration 038 -- boost_aceites: ligar RLS e revogar grants de anon/authenticated (30/12/2026)
--
-- JÁ APLICADA na produção em 30/12/2026 (Supabase trfklsdbsnmybsknjval, migração «boost_aceites_enable_rls», direto no banco, com autorização do Marcos).
-- Este arquivo é só o REGISTRO no repositório: não precisa ser rodada de novo. Se for (outro ambiente com a tabela boost_aceites e as roles do Supabase),
-- é idempotente: ENABLE ROW LEVEL SECURITY e REVOKE repetidos não fazem nada.
--
-- Mesmo padrão das migrations 018/019 (RLS ligado e nenhuma policy = deny-all para as roles da API pública; a aplicação usa a conexão direta do
-- servidor, que não depende de RLS). A tabela é criada pela 034, que NÃO foi alterada (o cabeçalho dela ainda diz «NÃO APLICADA»).
--
-- Número 038: 036 e 037 já estão reservados por PRs abertos do Programa de Colaboradores (#249, #250, #251, #257); conferido em 30/12/2026.
-- Requer as roles anon e authenticated (existem no Supabase); em um Postgres local sem elas o REVOKE falha.
--
-- COMO REVERTER (reabre o acesso das roles à tabela; volta ao padrão de grants do schema public, não ao estado anterior exato da tabela, que não foi conferido):
--   ALTER TABLE public.boost_aceites DISABLE ROW LEVEL SECURITY;
--   GRANT ALL ON public.boost_aceites TO anon, authenticated;

ALTER TABLE public.boost_aceites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.boost_aceites FROM anon, authenticated;
