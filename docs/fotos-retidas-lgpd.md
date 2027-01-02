# Fotos removidas: retenção e pedido de LGPD (FOTO-01)

Quando o dono remove uma foto na edição, ela sai da ocorrência, mas o **arquivo continua no R2** e a remoção fica registrada em `auditoria`
(`acao = 'foto_removida'`, `alvo_id` = ocorrência, `depois.quem` = usuário, `criado_em` = quando, `depois.reter_ate` = 90 dias depois).

- **Não há apagamento automático.** Passados os 90 dias, o arquivo continua lá até alguém apagar.
- **O endereço público do arquivo continua abrindo** para quem já o tiver (o bucket é público).
- Foto antiga em base64 é gravada no R2 (`objects/<ocorrência>/removidas/`) antes de sair, para poder ser apagada depois.

## Pedido de eliminação (Canal do titular, atendimento manual)

1. Rodar a consulta abaixo (somente leitura) com o id do usuário. Ela funciona mesmo depois de a ocorrência ou a conta serem excluídas.
   Se só houver a ocorrência, filtrar por `alvo_id`.
2. Apagar no R2 cada `arquivo` listado (e as fotos atuais das ocorrências da pessoa, em `objects.images`). Apagar é uma ação manual e com ordem.
3. Responder ao titular. A linha da `auditoria` não se altera (só aceita INSERT); depois do passo 2 ela aponta para um arquivo que não existe mais.

```sql
SELECT alvo_id AS ocorrencia, antes->>'arquivo' AS arquivo, criado_em AS removida_em, depois->>'reter_ate' AS reter_ate
  FROM auditoria
 WHERE acao = 'foto_removida' AND depois->>'quem' = :'usuario'
 ORDER BY criado_em;
```
