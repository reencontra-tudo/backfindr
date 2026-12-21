# Programa de Colaboradores: roteiro de ativação

Escrito em 21/12/2026. Cada passo só começa depois do anterior dar certo e só com a ordem do Marcos. **O saque continua desligado** e este roteiro não o liga.

| Quem | O que faz |
|---|---|
| **Só o Marcos** | Gera e guarda a chave, cria a variável na Vercel, dá as ordens de migration e de mescla, clica nas ações do admin, liga ou desliga interruptor |
| **Claude do chat** (com ordem) | Aplica as migrations no banco, faz as leituras de conferência |
| **Claude Code** (com ordem) | Mescla o PR, faz as conferências por GET público |

## 1. Gerar e guardar a chave de cifragem (Marcos)

A chave tem 32 bytes em base64. Ela protege o CPF na inscrição (e, no futuro, os dados de pagamento).

**Se a chave for perdida, os CPFs já gravados ficam ilegíveis para sempre.** Trocar a chave depois também torna os antigos ilegíveis. Por isso ela é guardada no cofre antes de ir para a Vercel.

No Terminal do Mac (o valor não aparece na tela):

```bash
openssl rand -base64 32 | ~/bin/cofre guardar vercel-backfindr-colaboradores-cifragem --stdin
```

```bash
~/bin/cofre descrever vercel-backfindr-colaboradores-cifragem "Variavel PIX_CHAVE_CIFRAGEM na Vercel do Backfindr; cifra o CPF dos colaboradores"
```

Guarde também uma segunda cópia fora deste Mac (gerenciador de senhas).

## 2. Criar a variável na Vercel (só o Marcos)

1. `~/bin/cofre copiar vercel-backfindr-colaboradores-cifragem`
2. No painel da Vercel: projeto backfindr, Settings, Environment Variables.
3. Nome `PIX_CHAVE_CIFRAGEM`, valor colado, ambiente **Production**.

O valor nunca passa pelo chat. A variável passa a valer no próximo deploy (o da mescla do passo 4).

## 3. Aplicar as migrations (Claude do chat, com ordem)

Antes: conferir o backup do dia e anotar o retrato atual (só leitura):

```sql
select slug, estado, interno from colaboradores order by slug;
select count(*), coalesce(sum(valor_centavos),0) from colaborador_lancamentos;
select conname from pg_constraint where conrelid='colaboradores'::regclass and contype='c' and pg_get_constraintdef(oid) ~ '\mestado\M';  -- esperado: só colaboradores_estado_check
```

Aplicar, nesta ordem (os arquivos estão no PR #257, em `src/db/migrations/`):

| Arquivo | O que faz |
|---|---|
| `036_colaboradores_elegibilidade.sql` | Cria a tabela do CPF cifrado e da declaração de conta no Brasil |
| `037_colaboradores_estados_fila.sql` | Acrescenta a fila, o marcador de conta de teste e os estados «fila» e «encerrado» |

São só acréscimos, e a gravação no formato de hoje foi ensaiada em banco descartável; por isso vêm antes da mescla.

Depois (só leitura):

```sql
select column_name from information_schema.columns where table_name='colaboradores' and column_name in ('fila_desde','teste');  -- 2 linhas
select pg_get_constraintdef(oid) from pg_constraint where conname='colaboradores_estado_check';  -- 6 estados
select relrowsecurity from pg_class where relname='colaborador_elegibilidade';  -- true
select count(*) from colaborador_elegibilidade;  -- 0
select slug, estado, interno, teste from colaboradores order by slug;  -- mesmas linhas de antes, teste = false
select count(*), coalesce(sum(valor_centavos),0) from colaborador_lancamentos;  -- igual ao anotado
```

## 4. Mesclar o PR de integração (#257)

Mesclar **só o #257**, com **merge commit** (não usar squash): ele reúne os PRs #249 a #255, que o GitHub passa a mostrar como mesclados.

Os PRs #258 (reativar encerrado) e #259 (saque de quem saiu) são opcionais e separados. Juntam entre si sem conflito. Para incluí-los: mesclá-los no branch do #257 antes deste passo, ou depois mudar a base deles para `main`.

## 5. Conferir depois do deploy (só GET público e leitura no banco)

| Conferência | Esperado |
|---|---|
| Deploy de Produção com o SHA da mescla | `success` |
| GET `https://backfindr.com/` e `/colaborador/seja` | 200 |
| GET `/colaborador/politica` | 200, com `data-versao="2026-12-20"` |
| GET `/api/v1/colaboradores/minha` sem login | 401 |
| GET `/api/v1/admin/colaboradores/lista` sem login | 401 |
| Banco: `select slug, estado, teste from colaboradores` | sem mudança |

Não abrir `/objeto` nem `/scan`. A chave só se prova na primeira inscrição real ou de teste feita pelo Marcos: se ela faltar, a inscrição responde «temporariamente indisponível» e nada é gravado. Depois de uma inscrição de teste: `select colaborador_id, left(cpf_cifrado,3), conta_no_brasil, politica_versao from colaborador_elegibilidade;` (esperado `v1:`).

## 6. A conta de teste que já existe (Marcos)

Em `/admin/colaboradores`, botão **Marcar como teste**. Sem isso ela continua ocupando 1 das 10 vagas. A página do próprio Backfindr nunca conta.

## 7. Se algo falhar

| Falhou | O que fazer |
|---|---|
| Chave ausente ou errada (inscrição «indisponível») | Corrigir a variável e refazer o deploy (Marcos). Nada foi gravado |
| Algo no código depois da mescla | Reverter a mescla por um PR novo (`git revert -m 1 <commit da mescla>`). As migrations podem ficar |
| É preciso parar novas inscrições já | Desligar `COLABORADORES_INSCRICAO` (Marcos). Isso também esconde o painel dos colaboradores |
| É preciso desfazer a 037 | Só depois de reverter o código. Usar o bloco «COMO DESFAZER» no fim do arquivo |
| É preciso desfazer a 036 | Só depois de reverter o código. Apaga os CPFs guardados: exportar antes se houver linhas, e só com ordem escrita |

**Se já houver alguém em «fila» ou «encerrado»,** o desfazer da 037 é recusado e nada muda. Antes, listar (`select id, slug, estado, fila_desde from colaboradores where estado in ('fila','encerrado')`) e o Marcos decide o destino de cada um: `saiu` permite a pessoa reativar sozinha depois; `excluido` não permite. Nenhum dos dois mexe no saldo quando feito direto no banco.

Depois de haver CPF gravado, o script de limpeza do modo teste passa a parar nesses registros (não apaga nada): revisar o script antes de usá-lo.
